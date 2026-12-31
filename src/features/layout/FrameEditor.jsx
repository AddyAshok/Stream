import { useEffect, useRef, useState } from "react";
import { FORMATS, recordLayout } from "../../lib/recordLayout.js";
import { edgesOf, moveEdge, sizeIn } from "./frame.js";
import css from "./layout.module.css";

const NOTES = { min: "Minimum size reached", max: "Maximum size reached" };
const [WIDTH, HEIGHT] = FORMATS["16:9"];
const KEYS = { ArrowLeft: ["x", -1], ArrowRight: ["x", 1], ArrowUp: ["y", -1], ArrowDown: ["y", 1] };

/** Lies over the 16:9 preview: click a tile, then drag its sides or move them with the arrow keys. */
export default function FrameEditor({ video, selected, onSelect }) {
  const ref = useRef(null);
  const drag = useRef(null);
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!note) return;
    const id = setTimeout(() => setNote(""), 2500);
    return () => clearTimeout(id);
  }, [note]);
  const { people, frame, shares, isFull, isOwn } = video;
  const { tiles } = recordLayout("16:9", people.length, 0, -1, { shares, isFull, frame: isOwn ? frame : null, keys: people.map((t) => t.key) });
  const active = people.find((t) => t.key === selected) || people[0];

  function start(e, side) {
    if (e.button) return;
    e.preventDefault();
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { side, frame, x: e.clientX, y: e.clientY, box: ref.current.getBoundingClientRect(), result: null };
  }
  function move(e) {
    const now = drag.current;
    if (!now) return;
    const { side, box } = now;
    const growth = { left: (now.x - e.clientX) / box.width, right: (e.clientX - now.x) / box.width, top: (now.y - e.clientY) / box.height, bottom: (e.clientY - now.y) / box.height }[side];
    if (!now.result && Math.abs(growth) < 0.005) return;
    const { frame: next, limit } = moveEdge(now.frame, active.key, side, growth);
    now.result = next;
    video.drag(next);
    setNote(NOTES[limit] || "");
  }
  function end() {
    const result = drag.current?.result;
    drag.current = null;
    if (result) video.save(result);
  }
  function handleKey(e, side) {
    const [axis, sign] = KEYS[e.key] || [];
    if (axis !== (side === "left" || side === "right" ? "x" : "y")) return;
    e.preventDefault();
    const growth = 0.01 * sign * (side === "left" || side === "top" ? -1 : 1);
    const { frame: next, limit } = moveEdge(frame, active.key, side, growth);
    video.save(next);
    setNote(NOTES[limit] || "");
  }

  const place = (box) => ({ left: `${(box.x / WIDTH) * 100}%`, top: `${(box.y / HEIGHT) * 100}%`, width: `${(box.width / WIDTH) * 100}%`, height: `${(box.height / HEIGHT) * 100}%` });
  const size = sizeIn(frame, active.key);
  return (
    <div ref={ref} className={css.editor}>
      {people.map((t, i) => <button key={t.key} type="button" className={css.pick} style={place(tiles[i])} aria-label={`Select ${t.name}`} aria-pressed={t === active} onClick={() => onSelect(t.key)} />)}
      <div className={css.selected} style={place(tiles[people.indexOf(active)])}>
        {edgesOf(frame, active.key).map((side) => {
          const isAcross = side === "left" || side === "right";
          const percent = Math.round(size[isAcross ? "width" : "height"] * 100);
          return (
            <div
              key={side}
              role="separator"
              tabIndex={0}
              aria-orientation={isAcross ? "vertical" : "horizontal"}
              aria-label={`${active.name}: ${side} side`}
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuetext={`${isAcross ? "Width" : "Height"} ${percent}%`}
              className={`${css.edge} ${css[side]}`}
              onPointerDown={(e) => start(e, side)}
              onPointerMove={move}
              onPointerUp={end}
              onPointerCancel={end}
              onLostPointerCapture={end}
              onKeyDown={(e) => handleKey(e, side)}
            />
          );
        })}
      </div>
      <p className={css.note} role="status">{note}</p>
    </div>
  );
}
