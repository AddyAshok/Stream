import { ANSWER_TIMEOUT_MS, NO_REPLY_MS, RETRY_MS } from "../config.js";
import { preferVideoCodecs, tuneVideo } from "./videoQuality.js";

export const isScreenCall = (call) => call.metadata?.kind === "screen";

/**
 * Every screen share travels on its own one-way calls (kind: "screen"), separate from the camera
 * calls in mesh.js. So the presenter's camera stays visible, screen audio can be sent too, and
 * several people can share at once. A share is recognized by this kind, never by a name.
 * Viewers only accept people whose member entry (from the interviewer's session) says they share.
 * onScreens gets { presenter id: stream }.
 */
export function createScreenLinks({ getPeer, onScreens }) {
  const outgoing = new Map(); // viewer id -> { call, seq, timer }
  const incoming = new Map(); // presenter id -> { call, stream }
  const pending = new Map(); // presenter id -> screen call that arrived before the interviewer's update
  let local = null; // my own screen stream
  let members = [];
  let self = null;

  const isMember = (id, seq) => members.some((m) => m.id === id && m.seq === seq);
  const isPresenter = (call) => members.some((m) => m.id === call.peer && m.seq === call.metadata?.seq && m.screen);

  // ---- Presenter side ----

  function drop(id) {
    const link = outgoing.get(id);
    if (!link) return;
    outgoing.delete(id); // first, so the "close" event does not trigger a retry
    clearTimeout(link.timer);
    link.call?.close();
  }

  function dial(viewer) {
    drop(viewer.id);
    const call = getPeer().call(viewer.id, local, {
      metadata: { kind: "screen", seq: self.seq },
      sdpTransform: preferVideoCodecs,
    });
    const link = { call, seq: viewer.seq };
    outgoing.set(viewer.id, link);
    const retryIn = (ms) => {
      clearTimeout(link.timer);
      link.timer = setTimeout(() => outgoing.get(viewer.id) === link && dial(viewer), ms);
    };
    if (!call) return retryIn(RETRY_MS); // signaling is reconnecting
    retryIn(ANSWER_TIMEOUT_MS);
    setTimeout(() => outgoing.get(viewer.id) === link && !call.peerConnection?.remoteDescription && retryIn(0), NO_REPLY_MS);
    const onLost = () => outgoing.get(viewer.id) === link && retryIn(RETRY_MS);
    call.on("close", onLost);
    call.on("error", onLost);
    const pc = call.peerConnection;
    pc?.addEventListener("connectionstatechange", () => {
      if (pc.connectionState !== "connected") return;
      clearTimeout(link.timer);
      tuneVideo(pc, outgoing.size, true);
    });
  }

  // ---- Viewer side ----

  const publish = () =>
    onScreens(Object.fromEntries([...incoming].filter(([, link]) => link.stream).map(([id, link]) => [id, link.stream])));

  function stopWatching(id) {
    const link = incoming.get(id);
    if (!link) return;
    incoming.delete(id); // first, so the "close" event is ignored
    link.call.close();
    publish();
  }

  function watch(call) {
    const id = call.peer;
    stopWatching(id);
    const link = { call, stream: null };
    incoming.set(id, link);
    // Shown only once connected, so the interviewer's app can help when the direct way is blocked.
    let stream = null;
    const show = () => {
      if (incoming.get(id) !== link || !stream || call.peerConnection?.connectionState !== "connected") return;
      link.stream = stream;
      publish();
    };
    call.on("stream", (next) => {
      stream = next;
      show();
    });
    call.on("close", () => incoming.get(id) === link && stopWatching(id));
    call.answer();
    call.peerConnection?.addEventListener("connectionstatechange", show);
  }

  function update() {
    const presenting = Boolean(local && self?.screen);
    for (const [id, link] of [...outgoing]) {
      if (!presenting || !isMember(id, link.seq)) drop(id);
    }
    if (presenting) members.forEach((m) => m.id !== self.id && !outgoing.has(m.id) && dial(m));
    for (const [id, { call }] of [...incoming]) if (!isPresenter(call)) stopWatching(id);
    for (const [id, call] of [...pending]) {
      if (!isPresenter(call)) continue;
      pending.delete(id);
      watch(call);
    }
  }

  return {
    sync(nextMembers, selfId) {
      const nextSelf = nextMembers.find((m) => m.id === selfId) || null;
      if (nextSelf?.seq !== self?.seq) [...outgoing.keys()].forEach(drop);
      members = nextSelf ? nextMembers : [];
      self = nextSelf;
      update();
    },
    setLocal(stream) {
      local = stream;
      [...outgoing.keys()].forEach(drop);
      update();
    },
    receive(call) {
      if (isPresenter(call)) return watch(call);
      const id = call.peer;
      pending.get(id)?.close();
      pending.set(id, call);
      setTimeout(() => {
        if (pending.get(id) !== call) return;
        pending.delete(id);
        call.close();
      }, 10000);
    },
    close() {
      members = [];
      self = null;
      local = null;
      update();
      pending.forEach((call) => call.close());
      pending.clear();
    },
  };
}
