import { ANSWER_TIMEOUT_MS, DEAD_CONNECTION_MS, DIRECT_RETRY_MS, NO_REPLY_MS, RETRY_MS } from "../config.js";
import { describeLink } from "./linkStats.js";
import { candidateTypes, logJoin } from "./joinLog.js";
import { createCallQuality } from "./callQuality.js";
import { preferVideoCodecs } from "./videoQuality.js";

/**
 * Direct video and audio connections from each participant to all the others.
 *
 * The member list from the interviewer is the truth: calls from anyone not in it are not answered.
 * In every pair the one who came later (larger seq) calls, so there are never two calls.
 * Rejoining gives a new seq, so an old connection is recognized and removed.
 */
export function createMesh({ getPeer, getOutgoingStream, onStreams, onTooMuch }) {
  const links = new Map(); // peer id -> { call, seq, stream, timer }
  const pending = new Map(); // peer id -> call that arrived before the member list
  const tries = new Map(); // peer id + seq -> answered calls that still did not connect
  let members = [];
  let self = null;

  // Only connected ones: a stream exists as soon as the call is answered, before any picture can arrive.
  const publish = () =>
    onStreams(Object.fromEntries([...links].filter(([, l]) => l.stream && l.isConnected).map(([id, l]) => [id, l.stream])));
  const findMember = (id, seq) => members.find((m) => m.id === id && m.seq === seq);
  /** What I send now. The quality control needs the camera in it. */
  function outgoing() {
    const stream = getOutgoingStream();
    quality.setCamera(stream.getVideoTracks()[0]);
    return stream;
  }
  const quality = createCallQuality({
    getLinks: () => [...links.values()].filter((l) => l.isConnected && l.call?.peerConnection).map((l) => l.call.peerConnection),
    onTooMuch,
  });

  function drop(id) {
    const link = links.get(id);
    if (!link) return;
    links.delete(id); // removed first, so the "close" event does not retry
    clearTimeout(link.timer);
    link.call?.close();
    publish();
  }

  function attach(member, call) {
    drop(member.id);
    const link = { call, seq: member.seq, stream: null, isConnected: false };
    links.set(member.id, link);
    const isCurrent = () => links.get(member.id) === link;

    // Only the caller retries; the other side waits for a new call.
    function retryIn(ms) {
      clearTimeout(link.timer);
      if (self.seq < member.seq) return;
      link.timer = setTimeout(() => isCurrent() && dial(member), ms);
    }
    function onLost() {
      if (!isCurrent()) return;
      const pc = call.peerConnection;
      logJoin("media", `call lost or FAILED (mine: ${candidateTypes(pc?.localDescription)}, theirs: ${candidateTypes(pc?.remoteDescription)})`);
      link.stream = null;
      link.isConnected = false;
      publish();
      retryIn(isHopeless() ? DIRECT_RETRY_MS : RETRY_MS);
    }

    const key = `${member.id}/${member.seq}`;
    const isHopeless = () => tries.get(key) >= 3; // try less often
    if (!call) return retryIn(RETRY_MS); // signaling is down right now
    if (self.seq > member.seq) {
      link.timer = setTimeout(() => {
        if (!isCurrent()) return;
        if (!call.peerConnection?.remoteDescription) return dial(member); // the call or its answer got lost
        tries.set(key, (tries.get(key) || 0) + 1);
        retryIn(isHopeless() ? DIRECT_RETRY_MS : ANSWER_TIMEOUT_MS - NO_REPLY_MS);
      }, NO_REPLY_MS);
    }
    call.on("stream", (stream) => {
      if (!isCurrent()) return;
      link.stream = stream;
      publish();
    });
    // The retry timer runs until the call is really connected: an answered call can still be blocked.
    let lostTimer;
    const setConnected = (on) => {
      if (!isCurrent() || link.isConnected === on) return;
      link.isConnected = on;
      publish();
    };
    const onState = () => {
      const pc = call.peerConnection;
      clearTimeout(lostTimer);
      if (!pc || !isCurrent()) return;
      if (pc.connectionState === "connected") {
        clearTimeout(link.timer);
        tries.delete(key);
        setConnected(true);
        quality.addLink(pc);
      } else if (pc.connectionState === "disconnected") lostTimer = setTimeout(() => setConnected(false), DEAD_CONNECTION_MS);
    };
    link.watch = () => call.peerConnection?.addEventListener("connectionstatechange", onState);
    link.watch();
    call.on("close", onLost);
    call.on("error", onLost);
  }

  function dial(member) {
    const options = { metadata: { seq: self.seq }, sdpTransform: preferVideoCodecs };
    attach(member, getPeer().call(member.id, outgoing(), options));
  }

  function accept(member, call) {
    attach(member, call);
    call.answer(outgoing(), { sdpTransform: preferVideoCodecs });
    links.get(member.id)?.watch?.(); // the connection exists only after answer()
  }

  return {
    /** Add and remove connections to match the new member list. */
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
      const others = members.filter((m) => m.id !== selfId);
      quality.setPeople(others.length, others.every((m) => m.hd));
    },

    /** In the list: answer. Otherwise wait a moment for the list, then reject. */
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

    /** For the debug panel: { peerId: { path, frames, audioBytes } }. */
    links: async () => Object.fromEntries(await Promise.all([...links].map(async ([id, link]) => [id, await describeLink(link.call, link.isConnected ? "direct" : "")]))),

    /** Video frames shown so far, per person: { peerId: count }. */
    async decodedFrames() {
      const counts = [...links].map(async ([id, { call }]) => {
        const stats = await call?.peerConnection?.getStats();
        const video = [...(stats?.values() || [])].find((s) => s.type === "inbound-rtp" && s.kind === "video");
        return [id, video?.framesDecoded];
      });
      return Object.fromEntries(await Promise.all(counts));
    },

    /** Swaps the outgoing mic or camera track without reconnecting. */
    replaceTrack(track) {
      if (!track) return;
      const swaps = [...links.values()].map(({ call }) => {
        const senders = call?.peerConnection?.getSenders() || [];
        return senders.find((s) => s.track?.kind === track.kind)?.replaceTrack(track).catch(() => {});
      });
      if (track.kind === "video") Promise.all(swaps).then(() => quality.setCamera(track));
    },

    close() {
      members = [];
      self = null;
      quality.setPeople(0, false);
      tries.clear();
      [...links.keys()].forEach(drop);
      pending.forEach((call) => call.close());
      pending.clear();
    },
  };
}
