import { useEffect, useRef } from "react";
import { usePlaying } from "../../hooks/usePlaying.js";
import css from "./layout.module.css";

/** Browsers deliver a person's sound only while some element plays their stream, so a hidden tile keeps one. */
function HiddenSound({ tile, audio }) {
  const ref = useRef(null);
  const volume = audio.tileVolume(tile.id);
  usePlaying(ref, { stream: tile.stream, isMuted: tile.hostMuted || !volume });
  useEffect(() => {
    ref.current.volume = volume;
  }, [volume]);
  return <audio ref={ref} autoPlay muted={tile.hostMuted || !volume} />;
}

function SmallVideo({ tile }) {
  const ref = useRef(null);
  usePlaying(ref, { stream: tile.stream, isMuted: true });
  return (
    <figure>
      <video ref={ref} autoPlay playsInline muted />
      <figcaption>{tile.name}</figcaption>
    </figure>
  );
}

/**
 * Tiles that are not on the stage. isVisible: small pictures for the host while their screen is
 * recorded; they lie outside the recorded area.
 */
export default function HiddenTiles({ tiles, audio, isVisible }) {
  return (
    <>
      {tiles.filter((t) => !t.isLocal && t.stream).map((t) => <HiddenSound key={t.id} tile={t} audio={audio} />)}
      {isVisible && tiles.length > 0 && (
        <aside className={css.hidden} aria-label="Hidden from recording">
          <p>Not in the recording</p>
          {tiles.map((t) => <SmallVideo key={t.id} tile={t} />)}
        </aside>
      )}
    </>
  );
}
