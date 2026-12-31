import { useEffect, useRef, useState } from "react";
import PersonCard from "./PersonCard.jsx";
import { CameraOffIcon, ExitFullScreenIcon, FullScreenIcon, MicIcon, MicOffIcon, SoundIcon, SoundOffIcon, SpotlightIcon, UnspotlightIcon } from "./Icons.jsx";
import { usePlaying } from "../hooks/usePlaying.js";
import { useFullView } from "../hooks/useFullView.js";
import { tileLook } from "../lib/tileLook.js";
import { themeStyle } from "../lib/tileThemes.js";

// Without blur support the phone look quietly becomes "letterbox".
const CAN_BLUR = Boolean(window.CSS?.supports?.("filter", "blur(1px)"));

/** Host mute, personal sound, personal spotlight and personal full screen. The text is hidden on small tiles, the icon stays. */
function TileActions({ tile, audio, isMain, isFull, onSpotlight, onHostMute, onFullScreen }) {
  const { id, name, hostMuted } = tile;
  const isOff = audio.isSilent || audio.isAllMuted || audio.isOff(id);
  return (
    <div className="tile-actions">
      {onHostMute && (
        <button
          className={`btn small ${hostMuted ? "off" : ""}`}
          type="button"
          aria-label={`${hostMuted ? "Unmute" : "Mute"} ${name}`}
          onClick={() => onHostMute(id, !hostMuted)}
        >
          {hostMuted ? <MicOffIcon /> : <MicIcon />}
          <span>{hostMuted ? "Unmute" : "Mute"}</span>
        </button>
      )}
      {!tile.isLocal && (
        <button
          className={`btn small icon-only ${isOff ? "off" : ""}`}
          type="button"
          aria-label={`${isOff ? "Unmute" : "Mute"} ${name}, only for you`}
          title={isOff ? "Unmute for me" : "Mute for me"}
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
          aria-label={`${isMain ? "Unspotlight" : "Spotlight"} ${name}`}
          onClick={() => onSpotlight(id)}
        >
          {isMain ? <UnspotlightIcon /> : <SpotlightIcon />}
          <span>{isMain ? "Unspotlight" : "Spotlight"}</span>
        </button>
      )}
      <button className="btn small" type="button" aria-label={`${isFull ? "Exit full screen" : "Full screen"} ${name}`} onClick={onFullScreen}>
        {isFull ? <ExitFullScreenIcon /> : <FullScreenIcon />}
        <span>{isFull ? "Exit full screen" : "Full screen"}</span>
      </button>
    </div>
  );
}

/** One person: 16:9 tile with name badge, mic state and actions. */
export default function VideoTile({ tile, style, isMain, audio, onSpotlight, onHostMute }) {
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

  return (
    <section
      ref={tileRef}
      className={`tile ${isLocal ? "local" : "remote"} look-${look} ${isMain ? "main" : ""} ${isCovering ? "covering" : ""}`}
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
      </div>
      {!(stream && videoOn && size) && (
        // Someone with mic and camera off has nothing to connect yet, so their tile is simply complete.
        <PersonCard name={name} isCameraOff={!videoOn} isConnecting={!isLocal && !stream && (videoOn || micOn)} />
      )}
      <TileActions tile={tile} audio={audio} isMain={isMain} isFull={isFull} onSpotlight={onSpotlight} onHostMute={onHostMute} onFullScreen={toggle} />
      <p className="tile-badge">
        {!micOn && (
          <span className="tile-muted"><MicOffIcon /><span>{hostMuted ? "Muted by interviewer" : "Mic off"}</span></span>
        )}
        {!videoOn && <span className="tile-muted" role="img" aria-label="Camera off" title="Camera off"><CameraOffIcon /></span>}
        <span className="tile-name">{name}{isLocal && <span className="tile-you"> (You)</span>}</span>
      </p>
    </section>
  );
}
