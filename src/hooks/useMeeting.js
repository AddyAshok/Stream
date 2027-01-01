import { NO_LOOKS } from "../features/looks/list.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { NO_LAYOUT } from "../features/layout/rules.js";
import { showReaction } from "../features/reactions/reactions.js";
import { showSpecial } from "../features/specials/specials.js";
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
  reactions: { floating: true, chat: true }, // what I may send; see features/reactions/rules.js
  inviteAccess: { canInvite: false, link: "" }, // see features/invites/rules.js
  filterAccess: { canUse: false }, // for the host also settings; see features/filters/rules.js
  arAccess: { isOff: false, isHeld: false, max: 100, chosen: null }, // see features/ar/rules.js
  lookAccess: NO_LOOKS, // see features/looks/rules.js
  backgroundAccess: { canUse: false, chosen: "", isHeld: false }, // the same; see features/backgrounds/rules.js
  layout: NO_LAYOUT, // the host's layout; see features/layout/rules.js
  invites: [], // interviewer only
  requests: [], // interviewer only
};

const ACTIONS = [
  "start", "end", "invite", "revoke", "approve", "reject", "setHostMuted", "setRecording",
  "requestAccess", "retry", "leave", "setMedia", "setFit", "setLandscape", "sendChat", "sendReaction", "sendSpecial", "askInviteLink", "recordInvite", "setInviteMode", "setMayInvite", "setFilter", "setMayFilter", "setAllMayFilter", "setFiltersInRecording", "setAr", "setArMax", "setArOff", "setLook", "setLooksOff", "setTints", "setBackground", "setMayChangeBackground", "setAllMayChangeBackground", "setBackgroundsInRecording", "setLayoutSizes", "setVideoFrame", "setTileHidden", "setLayoutOption", "setReactionSettings", "setReactionsBlocked", "setScreen", "replaceTrack", "getDecodedFrames", "getLinks",
];

/** Creates the session for the role and gives its state to React. */
export function useMeeting({ roomId, isHost, token, name, getOutgoingStream, onChat, onToken }) {
  const [state, setState] = useState(INITIAL);
  const [streams, setStreams] = useState({}); // peer id -> MediaStream
  const [screens, setScreens] = useState({}); // presenter's peer id -> MediaStream
  const session = useRef(null);

  // Handlers change on every render; through the ref the session always gets the latest.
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
        onScreens: setScreens,
        onChat: (msg) => latest.current.onChat(msg),
        onReaction: showReaction,
        onSpecial: showSpecial,
        onToken: (value) => latest.current.onToken(value),
      },
    });
    session.current = current;

    // Others notice at once when the tab closes.
    window.addEventListener("pagehide", current.destroy);
    return () => {
      window.removeEventListener("pagehide", current.destroy);
      current.destroy();
    };
    // token is left out on purpose: the session stays the same when a request is approved.
  }, [roomId, isHost, name]);

  const actions = useMemo(
    () => Object.fromEntries(ACTIONS.map((key) => [key, (...args) => session.current?.[key]?.(...args)])),
    [],
  );
  return { ...state, streams, screens, actions };
}
