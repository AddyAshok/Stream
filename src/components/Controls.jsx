import { canShareWholeScreen, deviceType } from "../lib/device.js";
import { themeStyle } from "../lib/tileThemes.js";
import ControlButton from "./ControlButton.jsx";
import {
  CameraIcon, CameraOffIcon, ExitFullScreenIcon, FullScreenIcon, HideIcon, LayoutIcon, LeaveIcon, MicIcon, MicOffIcon, PhoneIcon, ShareIcon, SoundIcon, SoundOffIcon, StartIcon,
} from "./Icons.jsx";
import RecordButtons from "./RecordButtons.jsx";
import { STR } from "../strings.js";

const FIT_NAMES = { blur: STR.common.blur, letterbox: STR.common.letterbox, crop: STR.common.crop };

/** Phones only: how my upright video looks to everyone, and in the recording. */
function PhoneFitMenu({ fit, onFit }) {
  return (
    <label className="btn fit-menu" data-short={FIT_NAMES[fit]}>
      <PhoneIcon />
      <select aria-label={STR.controls.myVideoStyle} value={fit} onChange={(e) => onFit(e.target.value)}>
        {Object.entries(FIT_NAMES).map(([mode, label]) => <option key={mode} value={mode}>{label}</option>)}
      </select>
    </label>
  );
}

/** My mic or camera: an icon, with a ring in my own color while it is on. */
function DeviceButton({ on, name, onIcon, offIcon, label, ...props }) {
  return <ControlButton icon={on ? onIcon : offIcon} className={`device ${on ? "on" : "off"}`} short={name} aria-label={label} title={label} {...props} />;
}

/** Toggle button whose text says what a press will do. */
function Toggle({ on, onText, offText, tone = "active", ...props }) {
  return <ControlButton className={on ? tone : ""} {...props}>{on ? onText : offText}</ControlButton>;
}

/** Interviewer only: start and end the meeting. */
function MeetingButton({ status, ready, actions }) {
  if (status === "waiting") {
    return <ControlButton icon={StartIcon} short={STR.controls.start} className="primary" disabled={!ready} onClick={actions.start}>{STR.controls.startMeeting}</ControlButton>;
  }
  const confirmEnd = () => window.confirm(STR.controls.endTheMeetingForEveryone) && actions.end();
  return <ControlButton icon={LeaveIcon} short={STR.controls.end} className="danger" disabled={status === "ended"} onClick={confirmEnd}>{STR.controls.endMeeting}</ControlButton>;
}

/** Control bar. With Hide UI it becomes the floating toolbar. */
export default function Controls({ isLayoutOpen, onLayout, audio, audioButtonRef, isAudioOpen, onAudio, isHost, meeting, media, screen, recorder, view, isLive, canShare, canLeave, color, landscape, fit, onFit, onPreview, onPhoneShare }) {
  const sharing = Boolean(screen.screenStream);
  const { actions, status } = meeting;
  const disabled = !media.stream;
  const isSoundOff = audio.isSilent || audio.isAllMuted;
  const isPhone = deviceType() === "mobile";
  const canShareScreen = isPhone || canShareWholeScreen(); // phones can always share photos and videos
  const confirmLeave = () => window.confirm(STR.controls.areYouSureYouWant) && actions.leave();

  return (
    <nav className={`controls ${view.toolbarIdle ? "idle" : ""}`} style={themeStyle(color)} aria-label={STR.controls.meetingControls}>
      <DeviceButton
        name={STR.common.mic}
        on={media.micOn}
        onIcon={MicIcon}
        offIcon={MicOffIcon}
        label={media.hostMuted ? STR.common.mutedByInterviewer : media.micOn ? STR.common.mute : STR.common.unmute}
        disabled={disabled || media.hostMuted}
        onClick={media.toggleMic}
      />
      <DeviceButton name={STR.common.camera} on={media.camOn} onIcon={CameraIcon} offIcon={CameraOffIcon} label={media.camOn ? STR.controls.turnOffCamera : STR.controls.turnOnCamera} disabled={disabled} onClick={media.toggleCam} />
      <ControlButton
        ref={audioButtonRef}
        icon={isSoundOff ? SoundOffIcon : SoundIcon}
        short={STR.common.audio}
        className={isSoundOff ? "off audio-button" : "audio-button"}
        aria-description={audio.isSilent ? STR.common.silentIsOn : audio.isAllMuted ? STR.controls.everyoneIsMutedForYou : undefined}
        aria-haspopup="dialog"
        aria-expanded={isAudioOpen}
        disabled={!audio.hasRemote && !isAudioOpen}
        onClick={onAudio}
      >
        {STR.common.audio}
      </ControlButton>
      <Toggle
        icon={ShareIcon}
        short={sharing ? STR.common.stop : STR.controls.share}
        on={sharing}
        onText={STR.common.stopSharing}
        offText={STR.controls.shareScreen}
        title={canShareScreen ? undefined : STR.controls.thisBrowserDoesNotSupport}
        disabled={!sharing && !(canShare && canShareScreen)}
        onClick={sharing ? screen.stop : isPhone ? onPhoneShare : screen.start}
      />
      <ControlButton icon={LayoutIcon} short="Layout" className="layout-button" aria-haspopup="dialog" aria-expanded={isLayoutOpen} disabled={!isLive} onClick={(e) => onLayout(e.currentTarget)}>Layout</ControlButton>
      {isHost && <RecordButtons recorder={recorder} isLive={isLive} canPreview={!disabled} onPreview={onPreview} />}
      <Toggle icon={HideIcon} short={view.focus ? STR.controls.showUi : STR.controls.hideUi} on={view.focus} onText={STR.controls.showUi} offText={STR.controls.hideUi} disabled={Boolean(recorder.capture)} onClick={view.toggleFocus} />
      <Toggle icon={view.fullscreen ? ExitFullScreenIcon : FullScreenIcon} short={view.fullscreen ? STR.controls.exit : STR.controls.full} on={view.fullscreen} onText={STR.common.exitFullScreen} offText={STR.common.fullScreen} disabled={Boolean(recorder.capture)} onClick={view.toggleFullscreen} />
      {isPhone && !landscape && <PhoneFitMenu fit={fit} onFit={onFit} />}
      {isHost ? (
        <MeetingButton status={status} ready={!disabled && meeting.phase === "joined"} actions={actions} />
      ) : (
        <ControlButton icon={LeaveIcon} short={STR.controls.leave} className="danger" disabled={!canLeave} onClick={confirmLeave}>{STR.controls.leaveMeeting}</ControlButton>
      )}
    </nav>
  );
}
