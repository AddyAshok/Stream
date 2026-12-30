import { useEffect, useRef } from "react";

/** Zoom jaisa tile: rounded box, neeche-left mein naam, mic band ho to uska nishaan. */
export default function VideoTile({ tile, hidden, waitingText }) {
  const { stream, name, micOn, videoOn, isLocal, mirrored } = tile;
  const videoRef = useRef(null);

  // srcObject React prop nahi hai, isliye ref se set karte hain.
  useEffect(() => {
    videoRef.current.srcObject = stream;
  }, [stream]);

  return (
    <section className={`tile ${isLocal ? "local" : "remote"} ${hidden ? "away" : ""}`} aria-label={name} aria-hidden={hidden}>
      <video ref={videoRef} className={mirrored ? "mirrored" : ""} autoPlay playsInline muted={isLocal} />
      {!stream && waitingText && <p className="tile-placeholder" role="status">{waitingText}</p>}
      {stream && !videoOn && <p className="tile-placeholder">Camera band hai</p>}
      <p className="tile-badge">
        {!micOn && <span className="tile-muted">Mic band</span>}
        <span className="tile-name">{name}{isLocal && " (Aap)"}</span>
      </p>
    </section>
  );
}
