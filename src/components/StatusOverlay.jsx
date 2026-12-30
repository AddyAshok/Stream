const reload = () => window.location.reload();
const REJOIN = { button: "Rejoin", action: reload };

// Participant ka phase -> stage ke upar ka message.
const PHASES = {
  connecting: { title: "Connecting...", text: "Looking for the interview room." },
  offline: { title: "The interviewer is not in the room yet", text: "Keep this page open. You will connect automatically when the interviewer arrives." },
  denied: {
    title: "You have not been invited to this interview.",
    text: "Ask the interviewer for your invite link, or send a request from here.",
    button: "Request to join",
  },
  requested: { title: "Request sent", text: "Waiting for the interviewer to approve..." },
  rejected: { title: "You have not been invited to this interview.", text: "The interviewer did not accept your request." },
};

const REASONS = {
  ended: { title: "Interview ended", text: "The interviewer has ended the meeting." },
  left: { title: "You left the meeting", text: "You can come back while the meeting is ongoing.", ...REJOIN },
  lost: { title: "Connection to the interviewer was lost", text: "Check your internet connection and rejoin.", ...REJOIN },
  full: { title: "Meeting is full. Maximum 6 participants are allowed.", text: "Try again when someone leaves.", ...REJOIN },
  removed: { title: "You were removed from the meeting", text: "Ask the interviewer for a new invite to come back." },
  replaced: { title: "The meeting was opened in another tab", text: "This invite is now being used in another tab.", ...REJOIN },
  "in-use": { title: "This invite link is in use on another device", text: "Leave the meeting on that device, or ask the interviewer for your own invite.", ...REJOIN },
  unsupported: { title: "Browser not supported", text: "Use a recent version of Chrome, Edge or Safari." },
};

const HOST_ENDED = {
  title: "Interview ended",
  text: "The meeting has ended and everyone has been disconnected.",
  button: "Create new interview",
  action: () => window.location.assign(window.location.pathname),
};

/** Kaunsa message dikhana hai; andar hone par null. */
export function overlayFor({ isHost, phase, reason, status, mediaError }) {
  if (phase === "closed") return REASONS[reason] || REASONS.lost;
  if (isHost && status === "ended") return HOST_ENDED;
  if (!isHost && PHASES[phase]) return PHASES[phase];
  if (mediaError) return { title: "Camera/mic did not start", text: mediaError, button: "Try again", action: reload };
  return null;
}

export default function StatusOverlay({ overlay, onRequest }) {
  return (
    <div className="overlay" role="alert">
      <h2>{overlay.title}</h2>
      <p>{overlay.text}</p>
      {overlay.button && (
        <button className="btn primary" type="button" onClick={overlay.action || onRequest}>{overlay.button}</button>
      )}
    </div>
  );
}
