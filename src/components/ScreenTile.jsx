import { useEffect, useRef } from "react";
import ChannelBadge from "./ChannelBadge.jsx";
import { useFullView } from "../hooks/useFullView.js";
import { themeStyle } from "../lib/tileThemes.js";
import { MoreIcon, ShareIcon } from "./Icons.jsx";
import { usePlaying } from "../hooks/usePlaying.js";
import { STR } from "../strings.js";

/** The shared screen, never cropped, with a label and a full screen button above it. */
export default function ScreenTile({ tile, style, isMain, audio, isCaptured, badge, onMenu, isOutOfRecording }) {
  const tileRef = useRef(null);
  const videoRef = useRef(null);
  const volume = audio.tileVolume(tile.id); // 0 while lib/callAudio.js plays the sound
  const { isFull, isCovering, toggle } = useFullView(tileRef);
  const label = STR.common.screenSharing(tile.name);
  // My whole screen contains this page, which would repeat inside itself without end.
  const isEndless = tile.isLocal && !isCaptured && tile.stream?.getVideoTracks()[0]?.getSettings().displaySurface === "monitor";

  const isMuted = tile.isLocal || tile.hostMuted || !volume;
  usePlaying(videoRef, { stream: tile.stream, isMuted });

  useEffect(() => {
    videoRef.current.volume = volume;
  }, [volume]);

  return (
    <section ref={tileRef} className={`tile screen ${isMain ? "main" : ""} ${isCovering ? "covering" : ""}`} style={{ ...style, ...themeStyle(tile.color) }} aria-label={label}>
      <header className="screen-header">
        <span className="screen-label" role="status"><ShareIcon />{label}{isOutOfRecording && !isCaptured && " (hidden from recording)"}</span>
        <button className="btn small" type="button" onClick={toggle}>{isFull ? STR.common.exitFullScreen : STR.common.fullScreen}</button>
        {onMenu && !isFull && <button className="btn small" type="button" aria-haspopup="menu" aria-label={`Layout of ${tile.name}'s screen`} title="Hide" onClick={(e) => onMenu(tile, e.currentTarget)}><MoreIcon /></button>}
      </header>
      <div className="screen-body">
        <video ref={videoRef} autoPlay playsInline muted={isMuted} />
        {!tile.stream && <p className="tile-placeholder">{STR.screenTile.loadingTheSharedScreen}</p>}
        {isEndless && <p className="tile-placeholder">{STR.screenTile.everyoneCanSeeYourWhole}</p>}
        {badge && <ChannelBadge badge={badge} isCaptured={isCaptured} />}
      </div>
    </section>
  );
}
