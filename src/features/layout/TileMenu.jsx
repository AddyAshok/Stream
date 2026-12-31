import { useRef } from "react";
import { SIZES } from "./shares.js";
import { usePopup } from "./usePopup.js";
import css from "./layout.module.css";

/** The menu of one tile. The host decides about the recording, a participant about their own view. */
export default function TileMenu({ layout, tile, anchor, onClose }) {
  const ref = useRef(null);
  const { place, close, onKeyDown } = usePopup({ ref, anchor, onClose });
  const isHidden = layout.isHidden(tile);
  const size = layout.sizeOf(tile);
  const name = tile.isScreen ? `${tile.name}'s screen` : tile.name;
  const run = (action) => () => {
    action();
    close();
  };

  return (
    <div ref={ref} className={css.menu} style={place} role="menu" aria-label={`Layout of ${name}`} onKeyDown={onKeyDown}>
      {layout.canResize && !tile.isScreen && Object.entries(SIZES).map(([id, label]) => (
        <button key={id} type="button" role="menuitemradio" aria-checked={size === id} onClick={run(() => layout.setSize(tile, id))}><i aria-hidden="true">{size === id && "✓"}</i>{label}</button>
      ))}
      <button type="button" role="menuitemcheckbox" aria-checked={isHidden} disabled={!layout.canHide(tile)} onClick={run(() => layout.setHidden(tile, !isHidden))}>
        <i aria-hidden="true">{isHidden && "✓"}</i>{layout.isHost ? "Hide from recording" : "Hide from my view"}
      </button>
      {!layout.isHost && layout.hiddenTiles.length > 0 && <button type="button" role="menuitem" onClick={run(layout.showAll)}><i />Show all tiles</button>}
      <button type="button" role="menuitem" onClick={run(layout.reset)}><i />Reset layout</button>
    </div>
  );
}
