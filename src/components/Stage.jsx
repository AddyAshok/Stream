import { useRef } from "react";
import { useElementSize } from "../hooks/useElementSize.js";
import { focusLayout, gridLayout } from "../lib/tileLayout.js";
import ScreenTile from "./ScreenTile.jsx";
import StatusOverlay from "./StatusOverlay.jsx";
import VideoTile from "./VideoTile.jsx";

const GAP = 10;
const PAIR_SMALLER = 30; // with two people, each frame is this much narrower and shorter than its half
const SCREEN_HEADER = 48; // same as .screen-header in styles.css

/** Equal CSS grid. Columns are half a tile wide so a short last row can be centred. */
function gridStyles(tiles, { width, height }) {
  const grid = gridLayout(tiles.length, width, height, GAP);
  const isPair = tiles.length === 2;
  const margin = GAP / 2 + (isPair ? PAIR_SMALLER / 2 : 0);
  return {
    container: {
      display: "grid",
      gridTemplateColumns: `repeat(${grid.columns * 2}, ${(grid.tileWidth + GAP) / 2}px)`,
      gridTemplateRows: `repeat(${grid.rows}, ${grid.tileHeight + GAP}px)`,
    },
    tiles: grid.tiles.map((t) => ({ gridArea: `${t.row} / ${t.column} / auto / span 2`, margin, aspectRatio: isPair ? "auto" : undefined })),
  };
}

/** Main tile + strip, placed by the same maths the recording uses. */
function focusStyles(tiles, mainId, { width, height }) {
  const header = tiles.find((t) => t.id === mainId).isScreen ? SCREEN_HEADER : 0;
  const layout = focusLayout(tiles.length - 1, width, height, GAP, header);
  const place = ({ x, y, width: w, height: h }) => ({ position: "absolute", left: x, top: y, width: w, height: h });
  let next = 0;
  return { container: {}, tiles: tiles.map((t) => place(t.id === mainId ? layout.main : layout.strip[next++])) };
}

/** All tiles stay in one container, so changing layout never restarts a video. */
export default function Stage({ stageRef, captureBox, tiles, mainId, note, overlay, onRequest, sound, onSpotlight, onHostMute }) {
  const areaRef = useRef(null);
  const size = useElementSize(areaRef);
  const styles = mainId ? focusStyles(tiles, mainId, size) : gridStyles(tiles, size);

  return (
    <main className={`stage ${captureBox ? "capture" : ""}`} ref={stageRef} style={captureBox}>
      {note && !captureBox && <p className="stage-note" role="status">{note}</p>}
      <div className="tiles" ref={areaRef} style={styles.container}>
        {tiles.map((tile, i) => {
          const shared = { tile, style: styles.tiles[i], isMain: tile.id === mainId, sound: sound.soundOf(tile.id), onSound: tile.isLocal ? null : sound.toggle };
          if (tile.isScreen) return <ScreenTile key={tile.id} {...shared} />;
          return (
            <VideoTile
              key={tile.id}
              {...shared}
              onSpotlight={tiles.length > 1 ? onSpotlight : null}
              onHostMute={tile.isLocal ? null : onHostMute}
            />
          );
        })}
      </div>
      {overlay && <StatusOverlay overlay={overlay} onRequest={onRequest} />}
    </main>
  );
}
