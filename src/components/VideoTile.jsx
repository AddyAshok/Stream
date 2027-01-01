import { useEffect, useRef, useState } from "react";
import ChannelBadge from "./ChannelBadge.jsx";
import PersonCard from "./PersonCard.jsx";
import { CameraIcon, CameraOffIcon, ExitFullScreenIcon, FullScreenIcon, MicIcon, MicOffIcon, MoreIcon, ShareIcon, SoundIcon, SoundOffIcon, SpotlightIcon, UnspotlightIcon } from "./Icons.jsx";
import FilterView, { isDrawn, useFilterPaused } from "../features/filters/FilterView.jsx";
import filterCss from "../features/filters/filters.module.css";
import { usePlaying } from "../hooks/usePlaying.js";
import { useFullView } from "../hooks/useFullView.js";
import { tileLook } from "../lib/tileLook.js";
import { themeStyle } from "../lib/tileThemes.js";
import { STR } from "../strings.js";

// Without blur support the phone look quietly becomes "letterbox".
const CAN_BLUR = Boolean(window.CSS?.supports?.("filter", "blur(1px)"));

/** Host mute, personal sound, personal spotlight and personal full screen. The text is hidden on small tiles, the icon stays. */
function TileActions({ tile, audio, isMain, isFull, onSpotlight, onHostMute, onFullScreen, onMenu }) {
  const { id, name, hostMuted } = tile;
  const isOff = audio.isSilent || audio.isAllMuted || audio.isOff(id);
  return (
    <div className="tile-actions">
      {onHostMute && (
        <button
          className={`btn small ${hostMuted ? "off" : ""}`}
          type="button"
          aria-label={`${hostMuted ? STR.common.unmute : STR.common.mute} ${name}`}
          onClick={() => onHostMute(id, !hostMuted)}
        >
          {hostMuted ? <MicOffIcon /> : <MicIcon />}
          <span>{hostMuted ? STR.common.unmute : STR.common.mute}</span>
        </button>
      )}
      {!tile.isLocal && (
        <button
          className={`btn small icon-only ${isOff ? "off" : ""}`}
          type="button"
          aria-label={STR.common.onlyForYou(isOff ? STR.common.unmute : STR.common.mute, name)}
          title={isOff ? STR.videoTile.unmuteForMe : STR.videoTile.muteForMe}
          disabled={audio.isSilent || audio.isAllMuted}
          onClick={() => audio.togglePerson(id, name)}
        >
          {isOff ? <SoundOffIcon /> : <SoundIcon />}
        </button>
      )}
      {onSpotlight && !isFull && (
        <button
          className={`btn small ${isMain ? "active" : ""}`}
          type="button"
          aria-label={`${isMain ? STR.videoTile.unspotlight : STR.videoTile.spotlight} ${name}`}
          onClick={() => onSpotlight(id)}
        >
          {isMain ? <UnspotlightIcon /> : <SpotlightIcon />}
          <span>{isMain ? STR.videoTile.unspotlight : STR.videoTile.spotlight}</span>
        </button>
      )}
      <button className="btn small" type="button" aria-label={`${isFull ? STR.common.exitFullScreen : STR.common.fullScreen} ${name}`} onClick={onFullScreen}>
        {isFull ? <ExitFullScreenIcon /> : <FullScreenIcon />}
        <span>{isFull ? STR.common.exitFullScreen : STR.common.fullScreen}</span>
      </button>
      {onMenu && !isFull && <button className="btn small icon-only tile-menu" type="button" aria-haspopup="menu" aria-label={`Layout of ${name}`} title="Size and hide" onClick={(e) => onMenu(tile, e.currentTarget, onFullScreen)}><MoreIcon /></button>}
    </div>
  );
}

/** Mic or camera: always shown, with a ring in the person's color while it is on. */
function DeviceState({ on, name, onIcon: OnIcon, offIcon: OffIcon }) {
  const label = `${name} ${on ? "on" : "off"}`;
  return <span className={`device-state ${on ? "on" : "off"}`} role="img" aria-label={label} title={label}>{on ? <OnIcon /> : <OffIcon />}</span>;
}

/** One person: 16:9 tile with name badge, mic state and actions. */
export default function VideoTile({ tile, style, isMain, isSpeaking, audio, onSpotlight, onHostMute, badge, isCaptured, onMenu, isOutOfRecording, isSwitching }) {
  const { stream, name, micOn, videoOn, hostMuted, isLocal, mirrored } = tile;
  const tileRef = useRef(null);
  const { isFull, isCovering, toggle } = useFullView(tileRef);
  const videoRef = useRef(null);
  const volume = audio.tileVolume(tile.id); // 0 while lib/callAudio.js plays the sound
  const backgroundRef = useRef(null);
  const [size, setSize] = useState(null);
  const look = tileLook(tile, size, CAN_BLUR);
  const hasBackground = look === "blur" && Boolean(stream) && videoOn;
  const readSize = (e) => setSize({ width: e.target.videoWidth, height: e.target.videoHeight });
  // hostMuted is also silenced here, so a modified app cannot get around the mute.
  const isMuted = isLocal || hostMuted || !volume;
  usePlaying(videoRef, { stream, isMuted });
  usePlaying(backgroundRef, { stream, isMuted: true, isShown: hasBackground });
  useEffect(() => {
    videoRef.current.volume = volume;
  }, [volume]);
  const mirror = mirrored ? "mirrored" : "";
  const isFilterPaused = useFilterPaused() && isDrawn(tile.filter);
  const hasFilter = Boolean(tile.filter) && videoOn && !isFilterPaused;

  return (
    <section
      ref={tileRef}
      data-id={tile.id}
      className={`tile ${isLocal ? "local" : "remote"} look-${look} ${isMain ? "main" : ""} ${micOn || videoOn ? "live" : ""} ${isSpeaking ? "speaking" : ""} ${tile.isSharing ? "sharing" : ""} ${isCovering ? "covering" : ""}`}
      style={{ ...style, ...themeStyle(tile.color) }}
      aria-label={name}
    >
      {/* Always 16:9: fills the tile, and is as large as possible in full screen. */}
      <div className="tile-frame">
        {hasBackground && (
          <video ref={backgroundRef} className={`tile-background ${mirror}`} autoPlay playsInline muted aria-hidden="true" />
        )}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className={`tile-video ${mirror}`}
          muted={isMuted}
          onLoadedMetadata={readSize}
          onResize={readSize}
        />
        {hasFilter && stream && size && isDrawn(tile.filter) && <FilterView key={tile.filter} id={tile.filter} videoRef={videoRef} isWhole={look !== "cover"} isMirrored={mirrored} />}
        {isSwitching && videoOn && <p className={filterCss.switching} role="status">Switching camera</p>}
      </div>
      {!(stream && videoOn && size) && (
        // Someone with mic and camera off has nothing to connect yet, so their tile is simply complete.
        <PersonCard name={name} isCameraOff={!videoOn} isConnecting={!isLocal && !stream && (videoOn || micOn)} />
      )}
      {badge && <ChannelBadge badge={badge} isCaptured={isCaptured} />}
      <TileActions tile={tile} audio={audio} isMain={isMain} isFull={isFull} onSpotlight={onSpotlight} onHostMute={onHostMute} onFullScreen={toggle} onMenu={onMenu} />
      <div className="tile-labels">
        {tile.isSharing && <p className="tile-sharing"><ShareIcon />{STR.videoTile.screenSharing}</p>}
        {hasFilter && !isCaptured && <p className="tile-badge">Filter on</p>}
        {tile.ar && videoOn && !isCaptured && <p className="tile-badge">AR on</p>}
        {tile.looks?.[0] && videoOn && !isCaptured && <p className="tile-badge">Enhanced</p>}
        {tile.looks?.[1] && videoOn && !isCaptured && <p className="tile-badge">Natural</p>}
        {tile.background && videoOn && !isCaptured && <p className="tile-badge">BG on</p>}
        {isOutOfRecording && !isCaptured && <p className="tile-badge">Hidden from recording</p>}
        <p className="tile-badge">
          <DeviceState name={STR.common.mic} on={micOn} onIcon={MicIcon} offIcon={MicOffIcon} />
          <DeviceState name={STR.common.camera} on={videoOn} onIcon={CameraIcon} offIcon={CameraOffIcon} />
          {hostMuted && <span className="tile-muted"><span>{STR.common.mutedByInterviewer}</span></span>}
          <span className="tile-name">{name}{isLocal && <span className="tile-you"> {STR.videoTile.you}</span>}</span>
        </p>
      </div>
    </section>
  );
}
