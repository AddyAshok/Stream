import { useEffect, useMemo, useRef, useState } from "react";
import { createHostSession } from "../lib/hostSession.js";
import { createParticipantSession } from "../lib/participantSession.js";

const INITIAL = {
  phase: "connecting",
  reason: "",
  problem: "", // why the last attempt to join failed
  attempt: 1,
  status: "waiting", // waiting | ongoing | ended
  startedAt: null,
  selfId: "",
  members: [],
  recording: "", // "16:9", "9:16", "both" or nothing
  presenterId: "", // who is sharing a screen
  invites: [], // sirf interviewer ke paas
  requests: [], // sirf interviewer ke paas
};

const ACTIONS = [
  "start", "end", "invite", "revoke", "approve", "reject", "setHostMuted", "setRecording",
  "requestAccess", "retry", "leave", "setMedia", "setFit", "setLandscape", "sendChat", "setScreen", "replaceTrack", "getDecodedFrames",
];

/** Role ke hisaab se session banata hai aur uski state React ko deta hai. */
export function useMeeting({ roomId, isHost, token, name, getOutgoingStream, onChat, onToken }) {
  const [state, setState] = useState(INITIAL);
  const [streams, setStreams] = useState({}); // peer id -> MediaStream
  const [remoteScreen, setRemoteScreen] = useState(null);
  const session = useRef(null);

  // Handlers har render par badalte hain; ref se session ko hamesha latest milta hai.
  const latest = useRef({});
  latest.current = { getOutgoingStream, onChat, onToken };

  useEffect(() => {
    const create = isHost ? createHostSession : createParticipantSession;
    const current = create({
      roomId,
      token,
      name,
      getOutgoingStream: () => latest.current.getOutgoingStream(),
      handlers: {
        onState: (patch) => setState((old) => ({ ...old, ...patch })),
        onStreams: setStreams,
        onScreen: setRemoteScreen,
        onChat: (msg) => latest.current.onChat(msg),
        onToken: (value) => latest.current.onToken(value),
      },
    });
    session.current = current;

    // Tab band ho to doosron ko turant pata chale.
    window.addEventListener("pagehide", current.destroy);
    return () => {
      window.removeEventListener("pagehide", current.destroy);
      current.destroy();
    };
    // token yahan jaan-boojh kar nahi hai: approve hone par session wahi rehta hai.
  }, [roomId, isHost, name]);

  const actions = useMemo(
    () => Object.fromEntries(ACTIONS.map((key) => [key, (...args) => session.current?.[key]?.(...args)])),
    [],
  );
  return { ...state, streams, remoteScreen, actions };
}
