import Peer from "peerjs";
import { JOIN_TIMEOUT_MS, PEER_SERVER, RETRY_MS } from "../config.js";
import { loadIceServers } from "./iceServers.js";
import { logJoin } from "./joinLog.js";

/**
 * Keeps a connection to the PeerJS server, which introduces people to each other. Running video and
 * audio do not depend on it. After a host refresh the old id stays taken for a while
 * ("unavailable-id"); the same retry covers that.
 *
 * onFail(reason) is called for each failed attempt, also when the server never answers.
 */
export function createSignaling({ id, onOpen, onFail, onUnavailable, onUnsupported, onCall, onConnection }) {
  let peer = null;
  let wasOpen = false; // this peer has been connected before
  let closed = false;
  let run = 0; // an older start() must not continue
  let isPaused = false;
  let lastError = ""; // PeerJS reports the reason first, then "disconnected"
  let fails = 0;
  let retryTimer = null;
  let answerTimer;

  function clearTimers() {
    clearTimeout(retryTimer);
    clearTimeout(answerTimer);
    retryTimer = null;
  }

  function waitForAnswer() {
    clearTimeout(answerTimer);
    answerTimer = setTimeout(() => {
      if (peer?.open) return;
      // Going back to "disconnected" keeps running calls; a peer that never connected starts again.
      if (wasOpen && !peer.disconnected) peer.disconnect();
      recover("no answer in time");
    }, JOIN_TIMEOUT_MS);
  }

  function recover(reason) {
    if (closed || isPaused || retryTimer || peer?.open) return;
    clearTimeout(answerTimer);
    const why = lastError || reason;
    lastError = "";
    logJoin("signaling", `FAILED: ${why}`);
    retryTimer = setTimeout(() => {
      retryTimer = null;
      if (wasOpen && !peer.destroyed && peer.disconnected) {
        waitForAnswer();
        peer.reconnect();
      } else start();
    }, Math.min(RETRY_MS, 1000 * 2 ** fails));
    fails += 1;
    onFail?.(why);
  }

  async function start() {
    const mine = ++run;
    isPaused = false;
    lastError = "";
    const old = peer;
    peer = null;
    wasOpen = false;
    old?.destroy();
    clearTimers();
    waitForAnswer();
    const options = { config: { iceServers: await loadIceServers() }, ...PEER_SERVER };
    if (closed || mine !== run) return;
    const next = id ? new Peer(id, options) : new Peer(options);
    peer = next;
    const isCurrent = () => !closed && next === peer;
    next.on("open", () => {
      if (!isCurrent()) return;
      wasOpen = true;
      fails = 0;
      lastError = "";
      clearTimers();
      logJoin("signaling", "connected");
      onOpen();
    });
    next.on("call", (call) => isCurrent() && onCall(call));
    next.on("connection", (conn) => isCurrent() && onConnection(conn));
    next.on("disconnected", () => isCurrent() && recover("disconnected"));
    next.on("error", (err) => {
      if (!isCurrent()) return;
      if (err.type === "browser-incompatible") onUnsupported();
      else if (err.type === "peer-unavailable") onUnavailable?.(err.message);
      else {
        lastError = err.type;
        setTimeout(() => isCurrent() && recover(err.type)); // PeerJS closes the peer after this event
      }
    });
  }

  /** After a network change the old socket can look open although nothing arrives. Running calls go on. */
  function refresh() {
    if (closed || isPaused || !wasOpen) return;
    fails = 0;
    if (peer.open) return peer.disconnect(); // its "disconnected" event connects again
    clearTimers();
    recover("network changed");
  }
  window.addEventListener("online", refresh);

  start();
  return {
    /** null while starting. */
    get peer() {
      return peer;
    },
    refresh,
    restart: start,
    /** Stops trying until restart(). */
    pause() {
      isPaused = true;
      run += 1;
      clearTimers();
    },
    destroy() {
      closed = true;
      window.removeEventListener("online", refresh);
      clearTimers();
      peer?.destroy();
    },
  };
}
