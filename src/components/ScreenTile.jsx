import { useEffect, useRef } from "react";
import { useFullView } from "../hooks/useFullView.js";

/** The shared screen, never cropped, with a label and a full screen button above it. */
export default function ScreenTile({ tile, style, isMain, audio }) {
  const tileRef = useRef(null);
  const videoRef = useRef(null);
  const volume = audio.tileVolume(tile.id); // 0 while lib/callAudio.js plays the sound
  const { isFull, isCovering, toggle } = useFullView(tileRef);
  const label = `${tile.name} is sharing their screen`;

  useEffect(() => {
    videoRef.current.srcObject = tile.stream;
  }, [tile.stream]);

  useEffect(() => {
    videoRef.current.volume = volume;
  }, [volume]);

  return (
    <section ref={tileRef} className={`tile screen ${isMain ? "main" : ""} ${isCovering ? "covering" : ""}`} style={style} aria-label={label}>
      <header className="screen-header">
        <span className="screen-label" role="status">{label}</span>
        <button className="btn small" type="button" onClick={toggle}>{isFull ? "Exit full screen" : "Full screen"}</button>
      </header>
      <div className="screen-body">
        <video ref={videoRef} autoPlay playsInline muted={tile.isLocal || tile.hostMuted || !volume} />
        {!tile.stream && <p className="tile-placeholder">Loading the shared screen...</p>}
      </div>
    </section>
  );
}
