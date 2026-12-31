import { canCaptureScreen, deviceType } from "../lib/device.js";
import ControlButton from "./ControlButton.jsx";
import {
  CameraIcon, CameraOffIcon, ExitFullScreenIcon, FullScreenIcon, HideIcon, LeaveIcon, MicIcon, MicOffIcon, PhoneIcon, ShareIcon, SoundIcon, SoundOffIcon, StartIcon,
} from "./Icons.jsx";
import RecordButtons from "./RecordButtons.jsx";

const FIT_NAMES = { blur: "Blur", letterbox: "Letterbox", crop: "Crop" };

/** Phones only: how my upright video looks to everyone, and in the recording. */
function PhoneFitMenu({ fit, onFit }) {
  return (
    <label className="btn fit-menu" data-short={FIT_NAMES[fit]}>
      <PhoneIcon />
      <select aria-label="My video style" value={fit} onChange={(e) => onFit(e.target.value)}>
        {Object.entries(FIT_NAMES).map(([mode, label]) => <option key={mode} value={mode}>{label}</option>)}
      </select>
    </label>
  );
}

/** Text badalne wala toggle button: text batata hai ki dabane par kya hoga. */
function Toggle({ on, onText, offText, tone = "active", ...props }) {
  return <ControlButton className={on ? tone : ""} {...props}>{on ? onText : offText}</ControlButton>;
}

/** Sirf interviewer: meeting start/end. */
function MeetingButton({ status, ready, actions }) {
  if (status === "waiting") {
    return <ControlButton icon={StartIcon} short="Start" className="primary" disabled={!ready} onClick={actions.start}>Start Meeting</ControlButton>;
  }
  const confirmEnd = () => window.confirm("End the meeting for everyone?") && actions.end();
  return <ControlButton icon={LeaveIcon} short="End" className="danger" disabled={status === "ended"} onClick={confirmEnd}>End Meeting</ControlButton>;
}

/** Control bar. Focus mode mein yahi floating toolbar ban jata hai. */
export default function Controls({ audio, audioButtonRef, isAudioOpen, onAudio, isHost, meeting, media, screen, recorder, view, isLive, canShare, canLeave, landscape, fit, onFit, onPreview, onPhoneShare }) {
  const sharing = Boolean(screen.screenStream);
  const { actions, status } = meeting;
  const disabled = !media.stream;
  const audioState = audio.isSilent ? "Silent" : audio.isAllMuted ? "Muted for me" : "Audio";
  const isPhone = deviceType() === "mobile";
  const confirmLeave = () => window.confirm("Are you sure you want to leave the meeting?") && actions.leave();

  return (
    <nav className={`controls ${view.toolbarIdle ? "idle" : ""}`} aria-label="Meeting controls">
      <Toggle
        icon={media.micOn ? MicIcon : MicOffIcon}
        short={media.hostMuted ? "Muted" : "Mic"}
        on={!media.micOn}
        tone="off"
        onText={media.hostMuted ? "Muted by interviewer" : "Turn on mic"}
        offText="Turn off mic"
        disabled={disabled || media.hostMuted}
        onClick={media.toggleMic}
      />
      <Toggle icon={media.camOn ? CameraIcon : CameraOffIcon} short="Camera" on={!media.camOn} tone="off" onText="Turn on camera" offText="Turn off camera" disabled={disabled} onClick={media.toggleCam} />
      <ControlButton
        ref={audioButtonRef}
        icon={audio.isSilent || audio.isAllMuted ? SoundOffIcon : SoundIcon}
        short={audio.isSilent ? "Silent" : audio.isAllMuted ? "Muted" : "Audio"}
        className={audio.isSilent || audio.isAllMuted ? "off audio-button" : "audio-button"}
        aria-label={`Audio controls${audioState === "Audio" ? "" : `: ${audioState}`}`}
        aria-haspopup="dialog"
        aria-expanded={isAudioOpen}
        disabled={!audio.hasRemote && !isAudioOpen}
        onClick={onAudio}
      >
        {audioState}
      </ControlButton>
      {(canCaptureScreen() || isPhone) && (
        <Toggle icon={ShareIcon} short={sharing ? "Stop" : "Share"} on={sharing} onText="Stop sharing" offText={isPhone ? "Share" : "Share screen"} disabled={!sharing && !canShare} onClick={sharing ? screen.stop : isPhone ? onPhoneShare : screen.start} />
      )}
      {isHost && <RecordButtons recorder={recorder} isLive={isLive} canPreview={!disabled} onPreview={onPreview} />}
      {isHost && <Toggle icon={HideIcon} short={view.focus ? "Show UI" : "Hide UI"} on={view.focus} onText="Show UI" offText="Hide UI" disabled={Boolean(recorder.capture)} onClick={view.toggleFocus} />}
      <Toggle icon={view.fullscreen ? ExitFullScreenIcon : FullScreenIcon} short={view.fullscreen ? "Exit" : "Full"} on={view.fullscreen} onText="Exit full screen" offText="Full screen" disabled={Boolean(recorder.capture)} onClick={view.toggleFullscreen} />
      {isPhone && !landscape && <PhoneFitMenu fit={fit} onFit={onFit} />}
      {isHost ? (
        <MeetingButton status={status} ready={!disabled && meeting.phase === "joined"} actions={actions} />
      ) : (
        <ControlButton icon={LeaveIcon} short="Leave" className="danger" disabled={!canLeave} onClick={confirmLeave}>Leave Meeting</ControlButton>
      )}
    </nav>
  );
}
