import { DEAD_CONNECTION_MS } from "../config.js";

/**
 * When a tab crashes or the internet drops, PeerJS takes a long time to notice.
 * Here a connection that stays "disconnected" for a few seconds counts as closed (a "close" event follows).
 */
export function closeWhenDead(conn) {
  const pc = conn.peerConnection;
  let timer;
  pc?.addEventListener("iceconnectionstatechange", () => {
    clearTimeout(timer);
    if (pc.iceConnectionState === "disconnected") timer = setTimeout(() => conn.close(), DEAD_CONNECTION_MS);
  });
}
