import { ANSWER_TIMEOUT_MS, RETRY_MS } from "../config.js";
import { preferVideoCodecs, tuneVideo } from "./videoQuality.js";

/**
 * Har participant ka baaki sab se seedha video/audio connection.
 *
 * Interviewer ki bheji member list hi sach hai: jo list mein nahi, uski call answer nahi hoti.
 * Har joda mein baad mein aane wala (bada seq) call karta hai, taaki do calls na banein.
 * Dobara judne par seq naya hota hai, isliye purana connection pehchaan kar hataya jata hai.
 */
export function createMesh({ getPeer, getOutgoingStream, onStreams }) {
  const links = new Map(); // peer id -> { call, seq, stream, timer }
  const pending = new Map(); // peer id -> call jo member list se pehle aa gayi
  let members = [];
  let self = null;

  const publish = () =>
    onStreams(Object.fromEntries([...links].filter(([, l]) => l.stream).map(([id, l]) => [id, l.stream])));
  const findMember = (id, seq) => members.find((m) => m.id === id && m.seq === seq);
  const tune = (link) => tuneVideo(link.call?.peerConnection, members.length - 1, false);

  function drop(id) {
    const link = links.get(id);
    if (!link) return;
    links.delete(id); // pehle hatao, taaki "close" event retry na kare
    clearTimeout(link.timer);
    link.call?.close();
    publish();
  }

  function attach(member, call) {
    drop(member.id);
    const link = { call, seq: member.seq, stream: null };
    links.set(member.id, link);
    const isCurrent = () => links.get(member.id) === link;

    // Sirf call karne wala retry karta hai; doosri taraf nayi call ka wait karti hai.
    function retryIn(ms) {
      clearTimeout(link.timer);
      if (self.seq < member.seq) return;
      link.timer = setTimeout(() => isCurrent() && dial(member), ms);
    }
    function onLost() {
      if (!isCurrent()) return;
      link.stream = null;
      publish();
      retryIn(RETRY_MS);
    }

    if (!call) return retryIn(RETRY_MS); // signaling abhi band hai
    retryIn(ANSWER_TIMEOUT_MS);
    call.on("stream", (stream) => {
      if (!isCurrent()) return;
      clearTimeout(link.timer);
      link.stream = stream;
      publish();
      const pc = call.peerConnection;
      if (pc.connectionState === "connected") tune(link);
      pc.addEventListener("connectionstatechange", () => pc.connectionState === "connected" && tune(link));
    });
    call.on("close", onLost);
    call.on("error", onLost);
  }

  function dial(member) {
    const options = { metadata: { seq: self.seq }, sdpTransform: preferVideoCodecs };
    attach(member, getPeer().call(member.id, getOutgoingStream(), options));
  }

  function accept(member, call) {
    attach(member, call);
    call.answer(getOutgoingStream(), { sdpTransform: preferVideoCodecs });
  }

  return {
    /** Nayi member list ke hisaab se connections jodo aur hatao. */
    sync(nextMembers, selfId) {
      const nextSelf = nextMembers.find((m) => m.id === selfId) || null;
      const selfChanged = nextSelf?.seq !== self?.seq;
      members = nextSelf ? nextMembers : [];
      self = nextSelf;
      for (const [id, link] of [...links]) {
        if (selfChanged || !findMember(id, link.seq)) drop(id);
      }
      for (const member of members) {
        if (member.id === selfId || links.has(member.id)) continue;
        const waiting = pending.get(member.id);
        if (waiting?.metadata?.seq === member.seq) {
          pending.delete(member.id);
          accept(member, waiting);
        } else if (self.seq > member.seq) {
          dial(member);
        }
      }
      links.forEach(tune);
    },

    /** List mein ho to answer karo, warna thodi der list ka wait karo aur phir reject. */
    receive(call) {
      const member = self && findMember(call.peer, call.metadata?.seq);
      if (member) return accept(member, call);
      if (pending.size >= 20) return call.close();
      pending.set(call.peer, call);
      setTimeout(() => {
        if (pending.get(call.peer) !== call) return;
        pending.delete(call.peer);
        call.close();
      }, 10000);
    },

    /** Video frames shown so far, per person: { peerId: count }. */
    async decodedFrames() {
      const counts = [...links].map(async ([id, { call }]) => {
        const stats = await call?.peerConnection?.getStats();
        const video = [...(stats?.values() || [])].find((s) => s.type === "inbound-rtp" && s.kind === "video");
        return [id, video?.framesDecoded];
      });
      return Object.fromEntries(await Promise.all(counts));
    },

    /** Swaps the outgoing mic track (plain <-> cleaned up) without reconnecting. */
    replaceAudioTrack(track) {
      if (!track) return;
      for (const { call } of links.values()) {
        const senders = call?.peerConnection?.getSenders() || [];
        senders.find((s) => s.track?.kind === "audio")?.replaceTrack(track).catch(() => {});
      }
    },

    close() {
      members = [];
      self = null;
      [...links.keys()].forEach(drop);
      pending.forEach((call) => call.close());
      pending.clear();
    },
  };
}
