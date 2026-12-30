import { useCallback, useEffect, useRef, useState } from "react";
import { createPeerSession } from "../lib/peerSession.js";

/**
 * peerSession ko React state se jodta hai. Local stream milte hi connect karta hai.
 * status: "connecting" | "waiting" | "connected" | "ended"
 */
export function usePeerCall({ roomId, isHost, localStream, getOutgoingStream, onDataOpen, onMessage }) {
  const [status, setStatus] = useState("connecting");
  const [remoteStream, setRemoteStream] = useState(null);
  const [endReason, setEndReason] = useState("");
  const session = useRef(null);

  // Handlers har render par badalte hain; ref se session ko hamesha latest milta hai.
  const latest = useRef({});
  latest.current = { getOutgoingStream, onDataOpen, onMessage };

  useEffect(() => {
    if (!localStream) return;
    const current = createPeerSession({
      roomId,
      isHost,
      getOutgoingStream: () => latest.current.getOutgoingStream(),
      handlers: {
        onStatus: setStatus,
        onRemoteStream: setRemoteStream,
        onDataOpen: () => latest.current.onDataOpen(),
        onMessage: (msg) => latest.current.onMessage(msg),
        onEnd: (reason) => {
          setEndReason(reason);
          setStatus("ended");
        },
      },
    });
    session.current = current;

    // Tab band ho to doosri taraf ko turant pata chale.
    const onPageHide = () => current.end();
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      current.destroy();
    };
  }, [roomId, isHost, localStream]);

  const send = useCallback((msg) => session.current?.send(msg), []);
  const endCall = useCallback(() => session.current?.end(), []);
  const replaceVideoTrack = useCallback((track) => session.current?.replaceVideoTrack(track), []);

  return { status, remoteStream, endReason, send, endCall, replaceVideoTrack };
}
