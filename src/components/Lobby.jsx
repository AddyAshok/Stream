import { useEffect, useRef, useState } from "react";
import { mediaMessage } from "../hooks/useLocalMedia.js";
import { unlockCallAudio } from "../lib/callAudio.js";
import { inAppBrowser } from "../lib/device.js";
import { copyText } from "../lib/utils.js";
import { CameraIcon, CameraOffIcon, MicIcon, MicOffIcon } from "./Icons.jsx";

/** WhatsApp, Instagram and similar apps open links in their own limited browser. Joining still works. */
function InAppBanner() {
  const [state, setState] = useState("");
  if (!inAppBrowser()) return null;
  const copy = async () => setState((await copyText(window.location.href)) ? "copied" : "shown");
  return (
    <section className="in-app" aria-label="Browser tip">
      <p>For the best experience, open this link in Chrome or Safari.</p>
      <button className="btn small" type="button" onClick={copy}>{state === "copied" ? "Link copied" : "Copy link"}</button>
      {state === "shown" && <input readOnly aria-label="Link to copy" value={window.location.href} onFocus={(e) => e.target.select()} />}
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
        <p className="app-title">Video Interview</p>
        <h1>Join the interview</h1>
        <div className={`lobby-preview ${camOn ? "" : "empty"}`}>
          {camOn ? <video ref={videoRef} className="mirrored" autoPlay playsInline muted aria-label="Your camera" /> : <span>Camera is off</span>}
        </div>
        <label htmlFor="name">Your name</label>
        <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" disabled={isAsking} required />
        <div className="lobby-toggles">
          <Toggle label="Mic" on={media.micOn} onIcon={MicIcon} offIcon={MicOffIcon} onClick={media.toggleMic} />
          <Toggle label="Camera" on={camOn} onIcon={CameraIcon} offIcon={CameraOffIcon} onClick={media.toggleCam} />
        </div>
        {message && <p className="notice" role="alert">{message}</p>}
        {isAsking ? (
          <>
            <p role="status">Your browser is asking to use the mic. Allow it to speak, or block it to only listen.</p>
            <button className="btn" type="button" onClick={joinWithoutMic}>Join without mic</button>
          </>
        ) : (
          <button className="btn primary" type="submit" disabled={!trimmed}>Join</button>
        )}
        <p className="hint">Mic and camera are off when you join, unless you turn them on. The camera is optional.</p>
      </form>
    </main>
  );
}
