import { useEffect, useRef, useState } from "react";
import { inAppBrowser, isAppleMobile } from "../../lib/device.js";
import { copyText } from "../../lib/utils.js";

const TITLES = {
  blocked: "The mic is not allowed",
  busy: "The mic is in use",
  waiting: "Waiting for your answer",
  missing: "No mic found",
  stopped: "The mic stopped",
  unsupported: "This browser cannot use the mic",
  insecure: "This link is not secure",
};

function browserName() {
  const agent = navigator.userAgent;
  if (/CriOS/.test(agent)) return "Chrome";
  if (/FxiOS|Firefox/.test(agent)) return "Firefox";
  if (/EdgiOS|EdgA/.test(agent)) return "Edge";
  if (/SamsungBrowser/.test(agent)) return "Samsung Internet";
  return isAppleMobile() ? "Safari" : "Chrome";
}

/** What to do, for this problem in this browser. */
function stepsFor(problem) {
  const browser = browserName();
  if (problem === "insecure") return ["Open the link that starts with https://"];
  if (inAppBrowser() || problem === "unsupported") return ["Copy the link below.", `Open ${isAppleMobile() ? "Safari" : "Chrome"} and paste it there.`, "Join again and turn on the mic."];
  if (problem === "busy") return ["End any phone call, and close other apps or tabs that use the mic.", "Come back here and tap Try again."];
  if (problem === "missing") return ["Connect your headset again, or unplug it to use the phone's own mic.", "Tap Try again."];
  if (problem === "stopped") return ["A phone call or another app may have taken the mic.", "Tap Try again."];
  const allow = isAppleMobile()
    ? browser === "Safari"
      ? ["Tap the menu button next to the web address.", "Open the website settings and set Microphone to Allow."]
      : [`Open the iPhone's Settings and choose ${browser}.`, "Turn on Microphone."]
    : ["Tap the icon to the left of the web address.", "Open Permissions and allow Microphone.", `Still not working? In the phone's Settings, open Apps, ${browser}, Permissions, and allow Microphone.`];
  if (problem === "waiting") return ["If your browser shows a question, tap Allow.", "No question? Then change the setting:", ...allow, "Tap Try again."];
  return [...allow, "Come back here and tap Try again."];
}

/** Why the mic does not work on this phone, how to fix it, and a button to try again. */
export function MicHelpSteps({ problem, onRetry }) {
  const [copied, setCopied] = useState("");
  const needsOtherBrowser = Boolean(inAppBrowser()) || problem === "unsupported";
  return (
    <div className="mic-help">
      <h2 id="mic-help-title">{TITLES[problem] || TITLES.busy}</h2>
      <p>You can listen without it. To speak:</p>
      <ol>{stepsFor(problem).map((step) => <li key={step}>{step}</li>)}</ol>
      {needsOtherBrowser && <button className="btn" type="button" onClick={async () => setCopied((await copyText(window.location.href)) ? "Link copied." : window.location.href)}>Copy link</button>}
      {copied && <p className="hint" role="status">{copied}</p>}
      {/* The request must start in this tap: phones refuse it otherwise. */}
      {problem !== "insecure" && <button className="btn primary" type="button" onClick={onRetry}>Try again</button>}
    </div>
  );
}

/** The same in the call, as a sheet from the bottom. */
export default function MicHelp({ problem, onRetry, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} className="preview-modal sheet" aria-labelledby="mic-help-title" onClose={onClose}>
      <header className="sheet-header"><span /><button className="btn small" type="button" aria-label="Close" onClick={() => ref.current.close()}>X</button></header>
      <MicHelpSteps problem={problem} onRetry={onRetry} />
    </dialog>
  );
}
