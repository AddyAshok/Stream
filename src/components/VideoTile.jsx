import { useEffect, useRef, useState } from "react";
import { MicIcon, MicOffIcon, SpotlightIcon, UnspotlightIcon } from "./Icons.jsx";
import { tileLook } from "../lib/tileLook.js";

// Without blur support the phone look quietly becomes "letterbox".
const CAN_BLUR = Boolean(window.CSS?.supports?.("filter", "blur(1px)"));

/** Host mute and personal spotlight. The text is hidden on small tiles, the icon stays. */
function TileActions({ tile, isMain, onSpotlight, onHostMute }) {
  const { id, name, hostMuted } = tile;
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
      {onSpotlight && (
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
    </div>
  );
}

/** One person: 16:9 tile with name badge, mic state and actions. */
export default function VideoTile({ tile, style, isMain, onSpotlight, onHostMute }) {
  const { stream, name, micOn, videoOn, hostMuted, isLocal, mirrored } = tile;
  const videoRef = useRef(null);
  const backgroundRef = useRef(null);
  const [size, setSize] = useState(null);
  const look = tileLook(tile, size, CAN_BLUR);
  const hasBackground = look === "blur" && Boolean(stream) && videoOn;
  const readSize = (e) => setSize({ width: e.target.videoWidth, height: e.target.videoHeight });
  // srcObject is not a React prop, so set it through the ref.
  useEffect(() => {
    videoRef.current.srcObject = stream;
  }, [stream]);
  useEffect(() => {
    if (hasBackground) backgroundRef.current.srcObject = stream;
  }, [hasBackground, stream]);
  const mirror = mirrored ? "mirrored" : "";

  return (
    <section className={`tile ${isLocal ? "local" : "remote"} look-${look} ${isMain ? "main" : ""}`} style={style} aria-label={name}>
      {hasBackground && (
        <video ref={backgroundRef} className={`tile-background ${mirror}`} autoPlay playsInline muted aria-hidden="true" />
      )}
      {/* hostMuted is also silenced here, so a modified app cannot get around the mute. */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        className={`tile-video ${mirror}`}
        muted={isLocal || hostMuted}
        onLoadedMetadata={readSize}
        onResize={readSize}
      />
      {!stream && !isLocal && <p className="tile-placeholder" role="status">Connecting...</p>}
      {stream && !videoOn && <p className="tile-placeholder">Camera is off</p>}
      <TileActions tile={tile} isMain={isMain} onSpotlight={onSpotlight} onHostMute={onHostMute} />
      <p className="tile-badge">
        {!micOn && (
          <span className="tile-muted"><MicOffIcon /><span>{hostMuted ? "Muted by interviewer" : "Mic off"}</span></span>
        )}
        <span className="tile-name">{name}{isLocal && " (You)"}</span>
      </p>
    </section>
  );
}
