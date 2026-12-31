import { useRef } from "react";
import { useSpeaking } from "../hooks/useSpeaking.js";
import { useElementSize } from "../hooks/useElementSize.js";
import { sharersFirst } from "../lib/buildTiles.js";
import { focusLayout, gridLayout } from "../lib/tileLayout.js";
import ScreenTile from "./ScreenTile.jsx";
import StatusOverlay from "./StatusOverlay.jsx";
import VideoTile from "./VideoTile.jsx";
import { STR } from "../strings.js";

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

/** Main tiles + strip, placed by the same maths the recording uses. */
function focusStyles(tiles, mainIds, { width, height }) {
  const mains = tiles.filter((t) => mainIds.includes(t.id));
  const rest = tiles.filter((t) => !mainIds.includes(t.id));
  const strip = [...rest.filter((t) => t.isScreen), ...sharersFirst(rest.filter((t) => !t.isScreen))];
  const layout = focusLayout(rest.length, width, height, GAP, mains[0].isScreen ? SCREEN_HEADER : 0, mains.length);
  const boxFor = (tile) => (mains.includes(tile) ? layout.mains[mains.indexOf(tile)] : layout.strip[strip.indexOf(tile)]);
  const place = ({ x, y, width: w, height: h }) => ({ position: "absolute", left: x, top: y, width: w, height: h });
  return { container: {}, tiles: tiles.map((t) => place(boxFor(t))) };
}

/** All tiles stay in one container in the same order, so changing layout never restarts a video. */
export default function Stage({ stageRef, captureBox, tiles, mainIds, note, isSharing, onStopSharing, overlay, audio, onSpotlight, onHostMute, badge }) {
  const areaRef = useRef(null);
  const size = useElementSize(areaRef);
  const speaking = useSpeaking(tiles);
  const styles = mainIds.length ? focusStyles(tiles, mainIds, size) : gridStyles(tiles, size);

  return (
    <main className={`stage ${captureBox ? "capture" : ""}`} ref={stageRef} style={captureBox}>
      {note && !captureBox && <p className="stage-note" role="status">{note}</p>}
      {isSharing && !overlay && !captureBox && (
        <div className="stage-note sharing-note">
          <span role="status">{STR.stage.youAreSharingYourScreen}</span>
          {onStopSharing && <button className="btn small danger" type="button" onClick={onStopSharing}>{STR.common.stopSharing}</button>}
        </div>
      )}
      <div className="tiles" ref={areaRef} style={styles.container}>
        {tiles.map((tile, i) => {
          const shared = { tile, style: styles.tiles[i], isMain: mainIds.includes(tile.id), audio, badge, isCaptured: Boolean(captureBox) };
          if (tile.isScreen) return <ScreenTile key={tile.id} {...shared} />;
          return (
            <VideoTile
              key={tile.id}
              {...shared}
              isSpeaking={speaking.includes(tile.id)}
              onSpotlight={tiles.length > 1 ? onSpotlight : null}
              onHostMute={tile.isLocal ? null : onHostMute}
            />
          );
        })}
      </div>
      {overlay && <StatusOverlay overlay={overlay} />}
    </main>
  );
}
