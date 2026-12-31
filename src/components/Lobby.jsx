import { useEffect, useRef, useState } from "react";
import { MicHelpSteps } from "../features/mobile/MicHelp.jsx";
import { useTouchLayout } from "../features/mobile/useScreen.js";
import { mediaMessage } from "../hooks/useLocalMedia.js";
import { unlockCallAudio } from "../lib/callAudio.js";
import { inAppBrowser } from "../lib/device.js";
import { copyText } from "../lib/utils.js";
import { CameraIcon, CameraOffIcon, MicIcon, MicOffIcon } from "./Icons.jsx";
import { STR } from "../strings.js";

/** WhatsApp, Instagram and similar apps open links in their own limited browser. Joining still works. */
function InAppBanner() {
  const [state, setState] = useState("");
  if (!inAppBrowser()) return null;
  const copy = async () => setState((await copyText(window.location.href)) ? "copied" : "shown");
  return (
    <section className="in-app" aria-label={STR.lobby.browserTip}>
      <p>{STR.lobby.forTheBestExperienceOpen}</p>
      <button className="btn small" type="button" onClick={copy}>{state === "copied" ? STR.lobby.linkCopied : STR.lobby.copyLink}</button>
      {state === "shown" && <input readOnly aria-label={STR.lobby.linkToCopy} value={window.location.href} onFocus={(e) => e.target.select()} />}
    </section>
  );
}

function Toggle({ on, label, onIcon: OnIcon, offIcon: OffIcon, onClick }) {
  return (
    <button className={`btn ${on ? "active" : ""}`} type="button" role="switch" aria-checked={on} aria-label={label} onClick={onClick}>
      {on ? <OnIcon /> : <OffIcon />} {label} {on ? "on" : "off"}
    </button>
  );
}

/** Before joining: name, mic and camera. Joining works whatever the person allows. */
export default function Lobby({ media, defaultName, onJoin }) {
  const [name, setName] = useState(defaultName);
  const [isAsking, setIsAsking] = useState(false); // the browser is asking about the mic
  const videoRef = useRef(null);
  const isDone = useRef(false);
  const trimmed = name.trim();
  const message = mediaMessage(media.problems, false);
  const { camOn, camTrack } = media;
  const hasMicHelp = useTouchLayout() && Boolean(media.problems.mic);

  useEffect(() => {
    if (camOn) videoRef.current.srcObject = new MediaStream([camTrack]);
  }, [camOn, camTrack]);

  function finish() {
    if (isDone.current) return;
    isDone.current = true;
    onJoin(trimmed);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!trimmed || isAsking) return;
    unlockCallAudio();
    setIsAsking(true);
    await media.start();
    finish();
  }

  function joinWithoutMic() {
    unlockCallAudio();
    media.skip();
    finish();
  }

  return (
    <main className="setup lobby">
      <InAppBanner />
      <form className="setup-card" onSubmit={handleSubmit}>
        <p className="app-title">{STR.common.videoInterview}</p>
        <h1>{STR.lobby.joinTheInterview}</h1>
        <div className={`lobby-preview ${camOn ? "" : "empty"}`}>
          {camOn ? <video ref={videoRef} className="mirrored" autoPlay playsInline muted aria-label={STR.lobby.yourCamera} /> : <span>{STR.common.cameraIsOff}</span>}
        </div>
        <label htmlFor="name">{STR.common.yourName}</label>
        <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" disabled={isAsking} required />
        <div className="lobby-toggles">
          <Toggle label={STR.common.mic} on={media.micOn} onIcon={MicIcon} offIcon={MicOffIcon} onClick={media.toggleMic} />
          <Toggle label={STR.common.camera} on={camOn} onIcon={CameraIcon} offIcon={CameraOffIcon} onClick={media.toggleCam} />
        </div>
        {message && <p className="notice" role="alert">{message}</p>}
        {hasMicHelp && <MicHelpSteps problem={media.problems.mic} onRetry={media.toggleMic} />}
        {isAsking ? (
          <>
            <p role="status">{STR.lobby.yourBrowserIsAskingTo}</p>
            <button className="btn" type="button" onClick={joinWithoutMic}>{STR.lobby.joinWithoutMic}</button>
          </>
        ) : (
          <button className="btn primary" type="submit" disabled={!trimmed}>{STR.lobby.join}</button>
        )}
        <p className="hint">{STR.lobby.micAndCameraAreOff}</p>
      </form>
    </main>
  );
}
