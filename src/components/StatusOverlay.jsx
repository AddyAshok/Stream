import { useState } from "react";
import { JOIN_ATTEMPTS } from "../config.js";
import { joinDetails } from "../lib/joinLog.js";
import { copyText } from "../lib/utils.js";
import { STR } from "../strings.js";

const REJOIN = { button: STR.statusOverlay.rejoin, action: "onRejoin" };

// Participant's phase -> message over the stage.
const PHASES = {
  connecting: { title: STR.common.connecting, text: STR.statusOverlay.lookingForTheInterviewRoom },
  offline: { title: STR.statusOverlay.theHostHasNotStarted, text: STR.statusOverlay.thisPageWillJoinAutomatically },
  denied: {
    title: STR.statusOverlay.youHaveNotBeenInvited,
    text: STR.statusOverlay.askTheInterviewerForYour,
    button: STR.statusOverlay.requestToJoin,
    action: "onRequest",
  },
  requested: { title: STR.statusOverlay.requestSent, text: STR.statusOverlay.waitingForTheInterviewerTo },
  rejected: { title: STR.statusOverlay.youHaveNotBeenInvited, text: STR.statusOverlay.theInterviewerDidNotAccept },
};

const REASONS = {
  ended: { title: STR.statusOverlay.interviewEnded, text: STR.statusOverlay.theInterviewerHasEndedThe },
  left: { title: STR.statusOverlay.youLeftTheMeeting, text: STR.statusOverlay.youCanComeBackWhile, ...REJOIN },
  lost: { title: STR.statusOverlay.connectionToTheInterviewerWas, text: STR.statusOverlay.checkYourInternetConnectionAnd, ...REJOIN },
  full: { title: STR.statusOverlay.meetingIsFullMaximum6, text: STR.statusOverlay.tryAgainWhenSomeoneLeaves, ...REJOIN },
  removed: { title: STR.statusOverlay.youWereRemovedFromThe, text: STR.statusOverlay.askTheInterviewerForA },
  replaced: { title: STR.statusOverlay.theMeetingWasOpenedIn, text: STR.statusOverlay.thisInviteIsNowBeing, ...REJOIN },
  "in-use": { title: STR.statusOverlay.thisInviteLinkIsIn, text: STR.statusOverlay.leaveTheMeetingOnThat, ...REJOIN },
  unsupported: { title: STR.statusOverlay.browserNotSupported, text: STR.statusOverlay.useARecentVersionOf },
};

// Why an attempt to join failed (lib/participantSession.js), with the next step.
const PROBLEMS = {
  signaling: { title: STR.statusOverlay.couldNotReachTheInterview, text: STR.statusOverlay.checkYourInternetAndTry },
  ice: { title: STR.statusOverlay.yourNetworkIsBlockingThe, text: STR.statusOverlay.switchBetweenWiFiAnd },
  reply: { title: STR.statusOverlay.theInterviewerSDeviceDid, text: STR.statusOverlay.checkYourInternetAndTry2 },
};

/** Which message to show; null when inside. actions: { onRequest, onRetry, onRejoin } */
export function overlayFor({ isHost, phase, reason, status, problem, attempt, ...actions }) {
  const withAction = (overlay) => ({ ...overlay, action: actions[overlay.action] });
  if (phase === "closed") return withAction(REASONS[reason] || REASONS.lost);
  if (isHost) return null; // after the meeting: CallEnded.jsx
  if (problem && phase === "failed") return withAction({ ...PROBLEMS[problem], button: STR.statusOverlay.retry, action: "onRetry", hasDetails: true });
  if (problem && phase === "connecting") {
    return withAction({ ...PROBLEMS[problem], progress: STR.statusOverlay.stillTryingOf(attempt, JOIN_ATTEMPTS), button: STR.statusOverlay.retryNow, action: "onRetry" });
  }
  return PHASES[phase] ? withAction(PHASES[phase]) : null;
}

/** What happened while joining, for whoever helps this person. */
function SupportDetails() {
  const [state, setState] = useState("");
  const copy = async () => setState((await copyText(joinDetails())) ? "copied" : "shown");
  return (
    <>
      <button className="btn small" type="button" onClick={copy}>{state === "copied" ? STR.statusOverlay.detailsCopied : STR.statusOverlay.copyDetailsForSupport}</button>
      {state === "shown" && <textarea className="support-details" readOnly rows={6} aria-label={STR.statusOverlay.detailsForSupport} value={joinDetails()} />}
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
