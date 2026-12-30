import { useRef } from "react";
import { useIsLandscape } from "../hooks/useIsLandscape.js";
import { tileLayout } from "../lib/tileLayout.js";
import StatusOverlay from "./StatusOverlay.jsx";
import VideoTile from "./VideoTile.jsx";

/** 1 se 6 tiles ka grid. spotlight = sirf host ka tile. */
export default function Stage({ tiles, spotlight, note, overlay, onRequest, onHostMute }) {
  const stageRef = useRef(null);
  const isLandscape = useIsLandscape(stageRef);
  const isHidden = (tile) => spotlight && !tile.isHost;
  const visible = tiles.filter((tile) => !isHidden(tile));
  const { rows, tracks, cells } = tileLayout(visible.length, isLandscape);

  function cellStyle(tile) {
    const cell = cells[visible.indexOf(tile)];
    return cell && { gridRow: cell.row + 1, gridColumn: `${cell.start + 1} / span ${cell.span}` };
  }

  return (
    <main className="stage" ref={stageRef}>
      {note && <p className="stage-note" role="status">{note}</p>}
      {/* Tiles ke beech ki jagah har tile ke margin se aati hai, taaki har row mein barabar rahe. */}
      <div className="tiles" style={{ gridTemplate: `repeat(${rows}, minmax(0, 1fr)) / repeat(${tracks}, minmax(0, 1fr))` }}>
        {tiles.map((tile) => (
          <VideoTile
            key={tile.id}
            tile={tile}
            hidden={isHidden(tile)}
            style={cellStyle(tile)}
            onHostMute={onHostMute && !tile.isLocal ? onHostMute : null}
          />
        ))}
      </div>
      {overlay && <StatusOverlay overlay={overlay} onRequest={onRequest} />}
    </main>
  );
}
