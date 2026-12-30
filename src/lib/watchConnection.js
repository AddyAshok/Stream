import { DEAD_CONNECTION_MS } from "../config.js";

/**
 * Tab crash ho ya internet jaye to PeerJS ko pata chalne mein kaafi der lagti hai.
 * Yahan "disconnected" kuch second tak bana rahe to connection band maan lete hain ("close" event aata hai).
 */
export function closeWhenDead(conn) {
  const pc = conn.peerConnection;
  let timer;
  pc?.addEventListener("iceconnectionstatechange", () => {
    clearTimeout(timer);
    if (pc.iceConnectionState === "disconnected") timer = setTimeout(() => conn.close(), DEAD_CONNECTION_MS);
  });
}
