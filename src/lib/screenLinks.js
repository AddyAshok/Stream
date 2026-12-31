import { ANSWER_TIMEOUT_MS, NO_REPLY_MS, RETRY_MS } from "../config.js";
import { preferVideoCodecs, tuneVideo } from "./videoQuality.js";

export const isScreenCall = (call) => call.metadata?.kind === "screen";

/**
 * Screen share travels on its own one-way calls, separate from the camera calls in mesh.js.
 * So the presenter's camera stays visible and screen audio can be sent too.
 * Viewers only accept the presenter named by the interviewer's session.
 */
export function createScreenLinks({ getPeer, onScreen }) {
  const outgoing = new Map(); // viewer id -> { call, seq, timer }
  let incoming = null; // call from the presenter
  let pending = null; // screen call that arrived before the interviewer's update
  let local = null; // my own screen stream
  let members = [];
  let self = null;
  let presenterId = "";

  const isMember = (id, seq) => members.some((m) => m.id === id && m.seq === seq);
  const isPresenter = (call) => call.peer === presenterId && isMember(call.peer, call.metadata?.seq);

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

  function stopWatching() {
    const old = incoming;
    incoming = null;
    old?.close();
    if (old) onScreen(null);
  }

  function watch(call) {
    stopWatching();
    incoming = call;
    // Shown only once connected, so the interviewer's app can help when the direct way is blocked.
    let stream = null;
    const show = () => call === incoming && stream && call.peerConnection?.connectionState === "connected" && onScreen(stream);
    call.on("stream", (next) => {
      stream = next;
      show();
    });
    call.on("close", () => call === incoming && stopWatching());
    call.answer();
    call.peerConnection?.addEventListener("connectionstatechange", show);
  }

  function update() {
    const presenting = local && self && presenterId === self.id;
    for (const [id, link] of [...outgoing]) {
      if (!presenting || !isMember(id, link.seq)) drop(id);
    }
    if (presenting) members.forEach((m) => m.id !== self.id && !outgoing.has(m.id) && dial(m));
    if (incoming && !isPresenter(incoming)) stopWatching();
    if (pending && isPresenter(pending)) {
      const call = pending;
      pending = null;
      watch(call);
    }
  }

  return {
    sync(nextMembers, selfId, nextPresenterId) {
      const nextSelf = nextMembers.find((m) => m.id === selfId) || null;
      if (nextSelf?.seq !== self?.seq) [...outgoing.keys()].forEach(drop);
      members = nextSelf ? nextMembers : [];
      self = nextSelf;
      presenterId = nextPresenterId || "";
      update();
    },
    setLocal(stream) {
      local = stream;
      [...outgoing.keys()].forEach(drop);
      update();
    },
    receive(call) {
      if (isPresenter(call)) return watch(call);
      pending?.close();
      pending = call;
      setTimeout(() => {
        if (pending !== call) return;
        pending = null;
        call.close();
      }, 10000);
    },
    close() {
      members = [];
      self = null;
      local = null;
      update();
      pending?.close();
      pending = null;
    },
  };
}
