import { useEffect, useState } from "react";
import { setHeight, setWidth, sizeIn } from "./frame.js";
import css from "./layout.module.css";

const NOTES = { min: "Minimum size reached", max: "Maximum size reached" };

/** Typed text counts when it is finished (Enter or leaving the field); the arrows count at once. */
function PercentInput({ label, value, disabled, onChange }) {
  const [typed, setTyped] = useState(null);
  const finish = (text) => {
    setTyped(null);
    const number = Number(text);
    if (text !== null && text !== "" && Number.isFinite(number) && Math.round(number) !== value) onChange(number / 100);
  };
  return (
    <span className={css.percent}>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={100}
        aria-label={label}
        disabled={disabled}
        value={typed ?? value}
        onChange={(e) => (e.nativeEvent.inputType ? setTyped(e.target.value) : finish(e.target.value))}
        onBlur={() => finish(typed)}
        onKeyDown={(e) => {
          if (e.key === "Enter") finish(typed);
          if (e.key === "ArrowUp" || e.key === "ArrowDown") e.stopPropagation(); // the arrows change the number here
        }}
      />%
    </span>
  );
}

/** What is in the 16:9 video: exact sizes, and who is left out. The same in the preview and in Layout. */
export default function VideoTiles({ layout, onSelect }) {
  const { video } = layout;
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!note) return;
    const id = setTimeout(() => setNote(""), 2500);
    return () => clearTimeout(id);
  }, [note]);
  const change = (setter, tile) => (value) => {
    const { frame, limit } = setter(video.frame, tile.key, value);
    video.save(frame);
    onSelect?.(tile.key);
    setNote(NOTES[limit] || "");
  };

  return (
    <section className={css.video} aria-label="16:9 video">
      <h3>In the 16:9 video</h3>
      <ul className={css.list}>
        {layout.tiles.map((tile) => {
          const name = tile.isScreen ? `${tile.name}'s screen` : tile.name;
          const isHidden = layout.isHidden(tile);
          const size = video.canEdit && video.people.includes(tile) ? sizeIn(video.frame, tile.key) : null;
          return (
            <li key={tile.id} className={css.row}>
              <span className={css.name}>{name}{tile.isLocal && !tile.isScreen && " (You)"}</span>
              {size && (
                <span className={css.sizes}>
                  W <PercentInput label={`Width of ${name} in percent`} value={Math.round(size.width * 100)} onChange={change(setWidth, tile)} />
                  H <PercentInput label={`Height of ${name} in percent`} value={Math.round(size.height * 100)} onChange={change(setHeight, tile)} />
                </span>
              )}
              <label className="check"><input type="checkbox" checked={isHidden} disabled={!layout.canHide(tile)} aria-label={`Hide ${name} from video`} onChange={(e) => layout.setHidden(tile, e.target.checked)} />Hide from video</label>
            </li>
          );
        })}
      </ul>
      {!video.canEdit && video.people.length > 1 && <p className="hint">Sizes can be changed in the normal grid, without spotlight or a shared screen.</p>}
      {video.canEdit && video.people.length <= 3 && <p className="hint">A height below 100% moves another tile above or below. 100% puts it back.</p>}
      <div className={css.buttons}>
        <button className="btn small" type="button" disabled={!video.canEdit} onClick={video.reset}>Reset preview layout</button>
        <span className={css.limit} role="status">{note}</span>
      </div>
    </section>
  );
}
