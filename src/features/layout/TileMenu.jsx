import { useRef } from "react";
import { SIZES } from "./shares.js";
import { useTouchLayout } from "../mobile/useScreen.js";
import { usePopup } from "./usePopup.js";
import css from "./layout.module.css";

/** The menu of one tile. On touch screens it also has the tile's other buttons: actions, [{ label, run }]. The host decides about the recording, a participant about their own view. */
export default function TileMenu({ layout, tile, anchor, onClose, actions }) {
  const isTouch = useTouchLayout();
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
    <div ref={ref} className={`${css.menu} sheet`} style={place} role="menu" aria-label={`Layout of ${name}`} onKeyDown={onKeyDown}>
      {isTouch && <header className="sheet-header"><h2>{name}</h2><button className="btn small" type="button" aria-label="Close menu" onClick={close}>X</button></header>}
      {isTouch && actions.map(({ label, run: action }) => <button key={label} type="button" role="menuitem" onClick={run(action)}><i />{label}</button>)}
      {layout.canResize && !tile.isScreen && Object.entries(SIZES).map(([id, label]) => (
        <button key={id} type="button" role="menuitemradio" aria-checked={size === id} onClick={run(() => layout.setSize(tile, id))}><i aria-hidden="true">{size === id && "✓"}</i>{label}</button>
      ))}
      <button type="button" role="menuitemcheckbox" aria-checked={isHidden} disabled={!layout.canHide(tile)} onClick={run(() => layout.setHidden(tile, !isHidden))}>
        <i aria-hidden="true">{isHidden && "✓"}</i>{layout.isHost ? "Hide from video" : "Hide from my view"}
      </button>
      {!layout.isHost && layout.hiddenTiles.length > 0 && <button type="button" role="menuitem" onClick={run(layout.showAll)}><i />Show all tiles</button>}
      <button type="button" role="menuitem" onClick={run(layout.reset)}><i />Reset layout</button>
    </div>
  );
}
