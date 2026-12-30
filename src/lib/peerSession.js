import Peer from "peerjs";
import { ANSWER_TIMEOUT_MS, ICE, RETRY_MS } from "../config.js";
import { preferVideoCodecs, raiseVideoBitrate } from "./videoQuality.js";

const CALL_OPTIONS = { sdpTransform: preferVideoCodecs };

/**
 * PeerJS ka poora connection logic (React se alag).
 * Interviewer "hr-ROOM" id par wait karta hai, candidate use call karta hai.
 *
 * handlers: onStatus, onRemoteStream, onDataOpen, onMessage, onEnd(reason)
 * reason: "self" | "remote" | "lost" | "busy" | "unsupported"
 */
export function createPeerSession({ roomId, isHost, getOutgoingStream, handlers }) {
  const hostId = `hr-${roomId}`;
  let peer = null;
  let call = null; // media connection
  let conn = null; // data connection
  let guestId = null; // interviewer side: abhi kaunsa candidate juda hai
  let live = false; // remote stream aa chuka hai
  let ended = false;
  let redialTimer;
  let recoverTimer;
  let reloadTimer;

  function clearTimers() {
    [redialTimer, recoverTimer, reloadTimer].forEach(clearTimeout);
  }

  function destroy() {
    ended = true;
    clearTimers();
    peer?.destroy();
  }

  function finish(reason) {
    if (ended) return;
    ended = true;
    clearTimers();
    handlers.onEnd(reason);
    // Thoda ruk kar band karo taaki "end" message doosri taraf pahunch jaye.
    setTimeout(() => peer?.destroy(), 500);
  }

  function send(message) {
    if (conn?.open) conn.send(message);
  }

  // Refs pehle null karte hain, taaki inka "close" event call khatam na maana jaye.
  function dropCurrent() {
    const old = [call, conn];
    call = null;
    conn = null;
    old.forEach((c) => c?.close());
  }

  // Sender ke encodings negotiation poora hone ke baad hi pakke hote hain.
  function boostWhenConnected(pc) {
    if (pc.connectionState === "connected") return raiseVideoBitrate(pc);
    pc.addEventListener("connectionstatechange", () => {
      if (pc.connectionState === "connected") raiseVideoBitrate(pc);
    });
  }

  function bindCall(next) {
    call = next;
    next.on("stream", (stream) => {
      if (next !== call || ended) return;
      live = true;
      clearTimeout(redialTimer);
      handlers.onStatus("connected");
      handlers.onRemoteStream(stream);
      boostWhenConnected(next.peerConnection);
    });
    next.on("error", () => next === call && live && finish("lost"));
    next.on("close", () => next === call && live && finish("remote"));
  }

  function bindConn(next) {
    conn = next;
    next.on("open", () => next === conn && handlers.onDataOpen());
    next.on("data", (msg) => {
      if (next !== conn || ended || !msg || typeof msg !== "object") return;
      if (msg.type === "end") finish("remote");
      else if (msg.type === "busy") finish("busy");
      else handlers.onMessage(msg);
    });
    next.on("error", (err) => {
      if (next === conn && live && err.type === "negotiation-failed") finish("lost");
    });
    next.on("close", () => next === conn && live && finish("remote"));
  }

  // ---- Interviewer side ----

  // Ek time par ek hi candidate. Chalu call ke beech aaya doosra banda reject hota hai.
  function admit(peerId) {
    if (ended || (live && peerId !== guestId)) return false;
    if (peerId !== guestId) {
      dropCurrent();
      guestId = peerId;
    }
    return true;
  }

  function onIncomingCall(next) {
    if (!admit(next.peer)) return next.close();
    const old = call;
    bindCall(next);
    old?.close();
    next.answer(getOutgoingStream(), CALL_OPTIONS);
  }

  function onIncomingConn(next) {
    if (!admit(next.peer)) {
      next.on("open", () => {
        next.send({ type: "busy" });
        setTimeout(() => next.close(), 1000);
      });
      return;
    }
    const old = conn;
    bindConn(next);
    old?.close();
  }

  // ---- Candidate side ----

  function redialIn(ms) {
    clearTimeout(redialTimer);
    redialTimer = setTimeout(dial, ms);
  }

  function dial() {
    // Signaling band ho to "open" event dobara aane par dial hoga.
    if (ended || live || !peer?.open) return;
    dropCurrent();
    bindCall(peer.call(hostId, getOutgoingStream(), CALL_OPTIONS));
    bindConn(peer.connect(hostId, { serialization: "json", reliable: true }));
    redialIn(ANSWER_TIMEOUT_MS);
  }

  // ---- Peer lifecycle ----

  // Signaling server se connection toote to dobara jodo. Chalu call par asar nahi padta.
  function recoverSoon() {
    clearTimeout(recoverTimer);
    recoverTimer = setTimeout(() => {
      if (ended || reloadTimer) return;
      if (peer.destroyed) start();
      else if (peer.disconnected) peer.reconnect();
    }, RETRY_MS);
  }

  function onPeerError(err) {
    if (ended) return;
    if (err.type === "browser-incompatible") {
      finish("unsupported");
    } else if (err.type === "peer-unavailable") {
      // Interviewer abhi room mein nahi hai.
      if (isHost || live) return;
      handlers.onStatus("waiting");
      redialIn(RETRY_MS);
    } else if (err.type === "unavailable-id" && !live) {
      // Refresh ke baad purani id server par kuch der atki rehti hai.
      reloadTimer = setTimeout(() => window.location.reload(), RETRY_MS);
    } else {
      recoverSoon();
    }
  }

  function start() {
    peer = isHost ? new Peer(hostId, { config: ICE }) : new Peer({ config: ICE });
    peer.on("open", () => {
      if (ended || live) return;
      if (isHost) handlers.onStatus("waiting");
      else dial();
    });
    peer.on("error", onPeerError);
    peer.on("disconnected", () => !ended && recoverSoon());
    if (isHost) {
      peer.on("call", onIncomingCall);
      peer.on("connection", onIncomingConn);
    }
  }

  start();

  return {
    send,
    destroy,
    end() {
      send({ type: "end" });
      finish("self");
    },
    // Screen share ke liye: renegotiation ke bina video track badlo.
    async replaceVideoTrack(track) {
      const senders = call?.peerConnection?.getSenders() || [];
      await senders.find((s) => s.track?.kind === "video")?.replaceTrack(track);
    },
  };
}
