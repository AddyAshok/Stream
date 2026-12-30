import { useEffect, useRef, useState } from "react";
import { MicIcon, MicOffIcon, SpotlightIcon, UnspotlightIcon } from "./Icons.jsx";
import TileFill from "./TileFill.jsx";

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
  const { stream, name, micOn, videoOn, hostMuted, isLocal, mirrored, deviceType } = tile;
  const videoRef = useRef(null);
  const [size, setSize] = useState(null);
  // Phones usually send upright video. Until the first frame arrives, go by the device type.
  const isPortrait = size ? size.height > size.width : deviceType === "mobile";
  const readSize = (e) => setSize({ width: e.target.videoWidth, height: e.target.videoHeight });
  // srcObject is not a React prop, so set it through the ref.
  useEffect(() => {
    videoRef.current.srcObject = stream;
  }, [stream]);
  const mirror = mirrored ? "mirrored" : "";

  return (
    <section className={`tile ${isLocal ? "local" : "remote"} ${isPortrait ? "portrait" : ""} ${isMain ? "main" : ""}`} style={style} aria-label={name}>
      {/* Upright video gets a 9:16 crop; a blurred copy fills the sides instead of black bars. */}
      {isPortrait && stream && videoOn && <TileFill videoRef={videoRef} />}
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
