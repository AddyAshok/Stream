import Peer from "peerjs";
import { ICE, RETRY_MS } from "../config.js";

/**
 * PeerJS server se connection banata aur tootne par dobara jodta hai.
 * Chalu video/audio par iska asar nahi padta. Host refresh kare to uski purani id
 * kuch der server par atki rehti hai ("unavailable-id"); tab bhi yahi retry chalta hai.
 */
export function createSignaling({ id, onOpen, onUnavailable, onUnsupported, onCall, onConnection }) {
  let peer = null;
  let closed = false;
  let timer;

  function recoverSoon() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (closed) return;
      if (peer.destroyed) start();
      else if (peer.disconnected) peer.reconnect();
    }, RETRY_MS);
  }

  function start() {
    peer = id ? new Peer(id, { config: ICE }) : new Peer({ config: ICE });
    peer.on("open", () => !closed && onOpen());
    peer.on("call", onCall);
    peer.on("connection", onConnection);
    peer.on("disconnected", () => !closed && recoverSoon());
    peer.on("error", (err) => {
      if (closed) return;
      if (err.type === "browser-incompatible") onUnsupported();
      else if (err.type === "peer-unavailable") onUnavailable?.(err.message);
      else recoverSoon();
    });
  }

  start();
  return {
    get peer() {
      return peer;
    },
    destroy() {
      closed = true;
      clearTimeout(timer);
      peer.destroy();
    },
  };
}
