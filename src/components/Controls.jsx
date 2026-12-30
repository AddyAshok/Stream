import { canCaptureScreen, deviceType } from "../lib/device.js";
import RecordButtons from "./RecordButtons.jsx";

/** Phones only: how my upright video looks to everyone, and in the recording. */
function PhoneFitMenu({ fit, onFit }) {
  return (
    <select className="btn" aria-label="My video style" value={fit} onChange={(e) => onFit(e.target.value)}>
      <option value="blur">Blur</option>
      <option value="letterbox">Letterbox</option>
      <option value="crop">Crop</option>
    </select>
  );
}

/** Text badalne wala toggle button: text batata hai ki dabane par kya hoga. */
function Toggle({ on, onText, offText, tone = "active", ...props }) {
  return <button className={`btn ${on ? tone : ""}`} type="button" {...props}>{on ? onText : offText}</button>;
}

/** Sirf interviewer: meeting start/end. */
function MeetingButton({ status, ready, actions }) {
  if (status === "waiting") {
    return <button className="btn primary" type="button" disabled={!ready} onClick={actions.start}>Start Meeting</button>;
  }
  const confirmEnd = () => window.confirm("End the meeting for everyone?") && actions.end();
  return <button className="btn danger" type="button" disabled={status === "ended"} onClick={confirmEnd}>End Meeting</button>;
}

/** Control bar. Focus mode mein yahi floating toolbar ban jata hai. */
export default function Controls({ isHost, meeting, media, screen, recorder, view, isLive, canShare, canLeave, landscape, fit, onFit, onPreview }) {
  const sharing = Boolean(screen.screenStream);
  const { actions, status } = meeting;
  const disabled = !media.stream;
  const confirmLeave = () => window.confirm("Are you sure you want to leave the meeting?") && actions.leave();

  return (
    <nav className={`controls ${view.toolbarIdle ? "idle" : ""}`} aria-label="Meeting controls">
      <Toggle
        on={!media.micOn}
        tone="off"
        onText={media.hostMuted ? "Muted by interviewer" : "Turn on mic"}
        offText="Turn off mic"
        disabled={disabled || media.hostMuted}
        onClick={media.toggleMic}
      />
      <Toggle on={!media.camOn} tone="off" onText="Turn on camera" offText="Turn off camera" disabled={disabled} onClick={media.toggleCam} />
      {canCaptureScreen() && (
        <Toggle on={sharing} onText="Stop sharing" offText="Share screen" disabled={!sharing && !canShare} onClick={sharing ? screen.stop : screen.start} />
      )}
      {isHost && <RecordButtons recorder={recorder} isLive={isLive} canPreview={!disabled} onPreview={onPreview} />}
      {isHost && <Toggle on={view.focus} onText="Show UI" offText="Hide UI" disabled={Boolean(recorder.capture)} onClick={view.toggleFocus} />}
      <Toggle on={view.fullscreen} onText="Exit full screen" offText="Full screen" disabled={Boolean(recorder.capture)} onClick={view.toggleFullscreen} />
      {deviceType() === "mobile" && !landscape && <PhoneFitMenu fit={fit} onFit={onFit} />}
      {isHost ? (
        <MeetingButton status={status} ready={!disabled && meeting.phase === "joined"} actions={actions} />
      ) : (
        <button className="btn danger" type="button" disabled={!canLeave} onClick={confirmLeave}>Leave Meeting</button>
      )}
    </nav>
  );
}
