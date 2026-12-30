import { useEffect, useRef } from "react";
import MicOffIcon from "./MicOffIcon.jsx";

/** Zoom jaisa tile: rounded box, neeche-left mein naam aur mic ka nishaan. */
export default function VideoTile({ tile, hidden, style, onHostMute }) {
  const { id, stream, name, micOn, videoOn, hostMuted, isLocal, mirrored } = tile;
  const videoRef = useRef(null);

  // srcObject React prop nahi hai, isliye ref se set karte hain.
  useEffect(() => {
    videoRef.current.srcObject = stream;
  }, [stream]);

  return (
    <section className={`tile ${isLocal ? "local" : "remote"} ${hidden ? "away" : ""}`} style={hidden ? undefined : style} aria-label={name} aria-hidden={hidden}>
      {/* hostMuted ki awaaz yahan bhi band hai, taaki badla hua app bhi mute ko bypass na kar sake. */}
      <video ref={videoRef} className={mirrored ? "mirrored" : ""} autoPlay playsInline muted={isLocal || hostMuted} />
      {!stream && !isLocal && <p className="tile-placeholder" role="status">Connecting...</p>}
      {stream && !videoOn && <p className="tile-placeholder">Camera is off</p>}
      {onHostMute && !hidden && (
        <button
          className={`btn small tile-mute ${hostMuted ? "off" : ""}`}
          type="button"
          aria-label={`${hostMuted ? "Unmute" : "Mute"} ${name}`}
          onClick={() => onHostMute(id, !hostMuted)}
        >
          {hostMuted ? "Unmute" : "Mute"}
        </button>
      )}
      <p className="tile-badge">
        {!micOn && (
          <span className="tile-muted"><MicOffIcon />{hostMuted ? "Muted by interviewer" : "Mic off"}</span>
        )}
        <span className="tile-name">{name}{isLocal && " (You)"}</span>
      </p>
    </section>
  );
}
