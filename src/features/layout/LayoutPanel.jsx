import { useRef } from "react";
import { SIZES } from "./shares.js";
import { usePopup } from "./usePopup.js";
import css from "./layout.module.css";

const formatTime = (time) => new Date(time).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

function Row({ layout, tile }) {
  const isHidden = layout.isHidden(tile);
  const name = tile.isScreen ? `${tile.name}'s screen` : tile.name;
  const size = layout.sizeOf(tile);
  const canHide = layout.canHide(tile);
  return (
    <li className={css.row}>
      <span className={css.name}>{name}{tile.isLocal && !tile.isScreen && " (You)"}</span>
      {layout.canResize && !tile.isScreen && layout.shown.includes(tile) && (
        <select aria-label={`Size of ${name}`} value={size} onChange={(e) => layout.setSize(tile, e.target.value)}>
          {!size && <option value="" disabled>Custom</option>}
          {Object.entries(SIZES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      )}
      {layout.isHost ? (
        <label className="check"><input type="checkbox" checked={isHidden} disabled={!canHide} aria-label={`Hide ${name} from recording`} onChange={(e) => layout.setHidden(tile, e.target.checked)} />Hide from recording</label>
      ) : (
        <button className="btn small" type="button" disabled={!canHide} aria-label={`${isHidden ? "Show" : "Hide"} ${name} ${isHidden ? "in" : "from"} my view`} onClick={() => layout.setHidden(tile, !isHidden)}>{isHidden ? "Show in my view" : "Hide from my view"}</button>
      )}
    </li>
  );
}

/** Everyone's size and visibility in one place; also reaches tiles that are hidden. room: the host's settings. */
export default function LayoutPanel({ layout, room, anchor, onClose }) {
  const ref = useRef(null);
  const { place, close, onKeyDown } = usePopup({ ref, anchor, onClose });
  const { isHost } = layout;
  return (
    <div ref={ref} className={css.panel} style={place} role="dialog" aria-label="Layout" onKeyDown={onKeyDown}>
      <header className={css.header}><h2>Layout</h2><button className="btn small" type="button" aria-label="Close layout" onClick={close}>X</button></header>
      <p className="hint">{isHost ? "The recordings use this layout." : "Changes only what you see."}{layout.canResize ? " You can also drag the lines between the tiles." : ""}</p>
      {!layout.canResize && <p className="hint">Sizes can be changed when at least two people are in the normal grid, without spotlight or a shared screen.</p>}
      <ul className={css.list}>{layout.tiles.map((tile) => <Row key={tile.id} layout={layout} tile={tile} />)}</ul>
      <div className={css.buttons}>
        <button className="btn small" type="button" onClick={layout.reset}>Reset layout</button>
        {!isHost && <button className="btn small" type="button" disabled={!layout.hiddenTiles.length} onClick={layout.showAll}>Show all tiles</button>}
      </div>
      {isHost && (
        <>
          <label className="check"><input type="checkbox" checked={room.hiddenAudio} onChange={(e) => layout.setOption("hiddenAudio", e.target.checked)} />Include audio of hidden participants</label>
          <label className="check"><input type="checkbox" checked={room.shared} onChange={(e) => layout.setOption("shared", e.target.checked)} />Apply layout to everyone</label>
          <h3>Recording activity</h3>
          {!room.log.length && <p className="hint">No tiles hidden from the recording in this call.</p>}
          <ul className={css.log}>
            {room.log.map(({ id, name, isHidden, time }) => <li key={id}><span>{name}: {isHidden ? "removed" : "added back"}</span> <span className="hint">{formatTime(time)}</span></li>)}
          </ul>
        </>
      )}
    </div>
  );
}
