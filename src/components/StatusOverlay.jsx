import { useState } from "react";
import { JOIN_ATTEMPTS } from "../config.js";
import { joinDetails } from "../lib/joinLog.js";
import { copyText } from "../lib/utils.js";

const REJOIN = { button: "Rejoin", action: "onRejoin" };

// Participant ka phase -> stage ke upar ka message.
const PHASES = {
  connecting: { title: "Connecting...", text: "Looking for the interview room." },
  offline: { title: "The host has not started the interview yet.", text: "This page will join automatically when the host starts." },
  denied: {
    title: "You have not been invited to this interview.",
    text: "Ask the interviewer for your invite link, or send a request from here.",
    button: "Request to join",
    action: "onRequest",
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

// Why an attempt to join failed (lib/participantSession.js), with the next step.
const PROBLEMS = {
  signaling: { title: "Could not reach the interview room", text: "Check your internet and try again." },
  ice: { title: "Your network is blocking the call", text: "Switch between Wi-Fi and mobile data, or turn off your VPN, and try again." },
  reply: { title: "The interviewer's device did not answer", text: "Check your internet and try again. If it keeps happening, tell the interviewer." },
};

/** Kaunsa message dikhana hai; andar hone par null. actions: { onRequest, onRetry, onRejoin } */
export function overlayFor({ isHost, phase, reason, status, problem, attempt, ...actions }) {
  const withAction = (overlay) => ({ ...overlay, action: actions[overlay.action] });
  if (phase === "closed") return withAction(REASONS[reason] || REASONS.lost);
  if (isHost) return null; // after the meeting: CallEnded.jsx
  if (problem && phase === "failed") return withAction({ ...PROBLEMS[problem], button: "Retry", action: "onRetry", hasDetails: true });
  if (problem && phase === "connecting") {
    return withAction({ ...PROBLEMS[problem], progress: `Still trying (${attempt} of ${JOIN_ATTEMPTS})...`, button: "Retry now", action: "onRetry" });
  }
  return PHASES[phase] ? withAction(PHASES[phase]) : null;
}

/** What happened while joining, for whoever helps this person. */
function SupportDetails() {
  const [state, setState] = useState("");
  const copy = async () => setState((await copyText(joinDetails())) ? "copied" : "shown");
  return (
    <>
      <button className="btn small" type="button" onClick={copy}>{state === "copied" ? "Details copied" : "Copy details for support"}</button>
      {state === "shown" && <textarea className="support-details" readOnly rows={6} aria-label="Details for support" value={joinDetails()} />}
    </>
  );
}

export default function StatusOverlay({ overlay }) {
  return (
    <div className="overlay" role="alert">
      <h2>{overlay.title}</h2>
      <p>{overlay.text}</p>
      {overlay.progress && <p>{overlay.progress}</p>}
      {overlay.button && <button className="btn primary" type="button" onClick={overlay.action}>{overlay.button}</button>}
      {overlay.hasDetails && <SupportDetails />}
    </div>
  );
}
