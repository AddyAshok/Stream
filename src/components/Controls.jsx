import { useEffect, useState } from "react";
import { usePhoneLayout } from "../features/mobile/useScreen.js";
import { canShareWholeScreen, deviceType } from "../lib/device.js";
import { themeStyle } from "../lib/tileThemes.js";
import ControlButton from "./ControlButton.jsx";
import {
  AddPersonIcon, BackgroundIcon, CameraIcon, CameraOffIcon, ChatIcon, ExitFullScreenIcon, FilterIcon, FlipCameraIcon, FullScreenIcon, HideIcon, LayoutIcon, LeaveIcon, MicIcon, MicOffIcon, MoreIcon, PhoneIcon, ShareIcon, SmileIcon, SoundIcon, SoundOffIcon, StartIcon,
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
function DeviceButton({ on, name, short = name, onIcon, offIcon, label, ...props }) {
  return <ControlButton icon={on ? onIcon : offIcon} className={`device ${on ? "on" : "off"}`} short={short} aria-label={label} title={label} {...props} />;
}

// Phones: the state of my mic, always in sight under the icon.
const MIC_STATUS = { on: "Mic on", off: "Mic off", asking: "Allow mic", waiting: "Allow mic", blocked: "Blocked", busy: "Mic busy", missing: "No mic", paused: "Paused", muted: "Muted", stopped: "Mic off", unsupported: "No mic", insecure: "No mic" };

/** Phones: the less used buttons, in a sheet above the bar. It stays in the page, so menus can find their button. */
function MoreSheet({ isOpen, onClose, children }) {
  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e) => !e.target.closest?.(".more-sheet, .more-button") && onClose();
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [isOpen]);
  return (
    <div className="more-sheet" role="dialog" aria-label="More" hidden={!isOpen} onClick={(e) => e.target.closest("button") && onClose()}>
      <header className="sheet-header"><h2>More</h2><button className="btn small close" type="button" aria-label="Close more">X</button></header>
      <div className="more-items">{children}</div>
    </div>
  );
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
export default function Controls({ isBackgroundOpen, onBackground, isFiltersOpen, onFilters, isLayoutOpen, onLayout, audio, audioButtonRef, isAudioOpen, onAudio, isHost, meeting, media, screen, recorder, view, isLive, canShare, canLeave, color, landscape, fit, onFit, onPreview, onPhoneShare, onReact, onChat, unread, onInvite }) {
  const isPhoneBar = usePhoneLayout();
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const sharing = Boolean(screen.screenStream);
  const { actions, status } = meeting;
  const disabled = !media.stream;
  const isSoundOff = audio.isSilent || audio.isAllMuted;
  const isPhone = deviceType() === "mobile";
  const canShareScreen = isPhone || canShareWholeScreen(); // phones can always share photos and videos
  const confirmLeave = () => window.confirm(STR.controls.areYouSureYouWant) && actions.leave();

  const devices = (
    <>
      <DeviceButton
        name={STR.common.mic}
        short={MIC_STATUS[media.micStatus]}
        on={media.micOn}
        onIcon={MicIcon}
        offIcon={MicOffIcon}
        label={media.hostMuted ? STR.common.mutedByInterviewer : media.micOn ? STR.common.mute : STR.common.unmute}
        disabled={disabled || media.hostMuted}
        onClick={media.toggleMic}
      />
      <DeviceButton name={STR.common.camera} on={media.camOn} onIcon={CameraIcon} offIcon={CameraOffIcon} label={media.camOn ? STR.controls.turnOffCamera : STR.controls.turnOnCamera} disabled={disabled} onClick={media.toggleCam} />
    </>
  );
  const flip = media.canFlip && (
    <ControlButton icon={FlipCameraIcon} short="Flip camera" className="flip-button icon-button" aria-label="Flip camera" title="Flip camera" disabled={disabled || media.isFlipping} onClick={media.flipCam}></ControlButton>
  );
  // onFilters is missing for participants who may not use filters.
  const filters = onFilters && (
    <ControlButton icon={FilterIcon} short="Filters" className="filters-button icon-button" aria-label="Filters" title="Filters" aria-haspopup="dialog" aria-expanded={isFiltersOpen} disabled={!isLive} onClick={(e) => onFilters(e.currentTarget)}><span>Filters</span></ControlButton>
  );
  // The same for onBackground.
  const background = onBackground && (
    <ControlButton icon={BackgroundIcon} short="Background" className="background-button icon-button" aria-label="Background" title="Background" aria-haspopup="dialog" aria-expanded={isBackgroundOpen} disabled={!isLive} onClick={(e) => onBackground(e.currentTarget)}><span>Background</span></ControlButton>
  );
  const share = (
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
  );
  const audioButton = (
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
  );
  const others = (
    <>
      <ControlButton icon={LayoutIcon} short="Layout" className="layout-button" aria-haspopup="dialog" aria-expanded={isLayoutOpen} disabled={!isLive} onClick={(e) => onLayout(e.currentTarget)}>Layout</ControlButton>
      {isHost && <RecordButtons recorder={recorder} isLive={isLive} canPreview={!disabled} onPreview={onPreview} />}
      <Toggle icon={HideIcon} short={view.focus ? STR.controls.showUi : STR.controls.hideUi} on={view.focus} onText={STR.controls.showUi} offText={STR.controls.hideUi} disabled={Boolean(recorder.capture)} onClick={view.toggleFocus} />
      <Toggle icon={view.fullscreen ? ExitFullScreenIcon : FullScreenIcon} short={view.fullscreen ? STR.controls.exit : STR.controls.full} on={view.fullscreen} onText={STR.common.exitFullScreen} offText={STR.common.fullScreen} disabled={Boolean(recorder.capture)} onClick={view.toggleFullscreen} />
      {isPhone && !landscape && <PhoneFitMenu fit={fit} onFit={onFit} />}
    </>
  );
  const exit = isHost ? (
    <MeetingButton status={status} ready={!disabled && meeting.phase === "joined"} actions={actions} />
  ) : (
    <ControlButton icon={LeaveIcon} short={STR.controls.leave} className="danger" disabled={!canLeave} onClick={confirmLeave}>{STR.controls.leaveMeeting}</ControlButton>
  );

  if (isPhoneBar) {
    return (
      <nav className={`controls phone-bar ${view.toolbarIdle ? "idle" : ""}`} style={themeStyle(color)} aria-label={STR.controls.meetingControls}>
        {devices}
        {share}
        <ControlButton icon={SmileIcon} short="React" disabled={!isLive} onClick={onReact}>React</ControlButton>
        <ControlButton icon={ChatIcon} short={unread ? `Chat (${unread})` : "Chat"} className={unread ? "active" : ""} onClick={onChat}>{unread ? `Chat, ${unread} new` : "Chat"}</ControlButton>
        <ControlButton icon={MoreIcon} short={recorder.recording ? "Rec, more" : "More"} className={`more-button ${recorder.recording ? "off" : ""}`} aria-haspopup="dialog" aria-expanded={isMoreOpen} onClick={() => setIsMoreOpen((open) => !open)}>More</ControlButton>
        {exit}
        <MoreSheet isOpen={isMoreOpen} onClose={() => setIsMoreOpen(false)}>
          {onInvite && <ControlButton icon={AddPersonIcon} short="Add person" onClick={onInvite}>Add person</ControlButton>}
          {flip}
          {filters}
          {background}
          {audioButton}
          {others}
        </MoreSheet>
      </nav>
    );
  }
  return (
    <nav className={`controls ${view.toolbarIdle ? "idle" : ""}`} style={themeStyle(color)} aria-label={STR.controls.meetingControls}>
      {devices}
      {flip}
      {audioButton}
      {share}
      {others}
      {filters}
      {background}
      {exit}
    </nav>
  );
}
