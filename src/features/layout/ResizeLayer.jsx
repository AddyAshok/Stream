import { useEffect, useRef, useState } from "react";
import { arrangeGrid, dividersOf, moveDivider } from "./shares.js";
import { usePhoneLayout } from "../mobile/useScreen.js";
import css from "./layout.module.css";

const KEY_STEP = 0.02;
const NOTE_MS = 2500;
const NOTES = { min: "Minimum size reached", max: "Maximum size reached" };

/** The lines between the tiles, to drag or to move with the arrow keys. style: where the tiles are. */
export default function ResizeLayer({ layout, size, gap, pairInset, style }) {
  const { shares, view, shown } = layout;
  const people = shown.filter((t) => !t.isScreen);
  const [note, setNote] = useState(null); // { limit }: a new object restarts the timer
  const drag = useRef(null);
  const isPhone = usePhoneLayout();
  useEffect(() => {
    if (!note) return;
    const id = setTimeout(() => setNote(null), NOTE_MS);
    return () => clearTimeout(id);
  }, [note]);
  const grid = arrangeGrid(people.length, view.shares, view.isFull, size.width, size.height, gap, pairInset, isPhone);
  const sumOf = (list) => list.reduce((total, i) => total + shares[i], 0);
  const names = (list) => list.map((i) => people[i].name).join(", ");

  function show(limit) {
    if (limit) setNote((old) => (old?.limit === limit && drag.current ? old : { limit }));
  }

  function start(e, line) {
    if (e.button) return;
    e.preventDefault();
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    // Share per pixel: along a row it is that row's share, between rows it is everything.
    const space = line.isVertical ? grid.box.width - grid.space * (line.around.length - 1) : grid.box.height - grid.space * (grid.rows.length - 1);
    drag.current = { line, shares, from: line.isVertical ? e.clientX : e.clientY, before: sumOf(line.before), perPixel: (line.isVertical ? sumOf(line.around) : 1) / space, result: null };
  }
  function move(e) {
    const now = drag.current;
    if (!now) return;
    const delta = (now.line.isVertical ? e.clientX : e.clientY) - now.from;
    if (!delta && !now.result) return;
    const { shares: next, limit } = moveDivider(now.shares, now.line, now.before + delta * now.perPixel);
    now.result = next;
    layout.drag(next);
    if (limit) show(limit);
    else setNote(null);
  }
  function end() {
    const result = drag.current?.result;
    drag.current = null;
    if (result) layout.save(result);
  }
  function handleKey(e, line) {
    const step = (line.isVertical ? { ArrowLeft: -1, ArrowRight: 1 } : { ArrowUp: -1, ArrowDown: 1 })[e.key];
    if (!step) return;
    e.preventDefault();
    const { shares: next, limit } = moveDivider(shares, line, sumOf(line.before) + step * KEY_STEP);
    layout.save(next);
    if (limit) show(limit);
  }

  return (
    <div className={css.layer} style={style}>
      {dividersOf(grid).map((line) => {
        const { now, from, to } = moveDivider(shares, line, sumOf(line.before));
        const percent = (value) => Math.round(value * 100);
        return (
          <div
            key={line.id}
            role="separator"
            tabIndex={0}
            aria-orientation={line.isVertical ? "vertical" : "horizontal"}
            aria-label={`Resize ${names(line.before)} and ${names(line.after)}`}
            aria-valuenow={percent(now)}
            aria-valuemin={percent(from)}
            aria-valuemax={percent(to)}
            aria-valuetext={line.before.map((i) => `${people[i].name} ${percent(shares[i])}%`).join(", ")}
            className={`${css.divider} ${line.isVertical ? css.vertical : css.horizontal}`}
            style={{ left: line.x, top: line.y, [line.isVertical ? "height" : "width"]: line.length }}
            onPointerDown={(e) => start(e, line)}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
            onLostPointerCapture={end}
            onKeyDown={(e) => handleKey(e, line)}
          />
        );
      })}
      <p className={css.note} role="status">{note && NOTES[note.limit]}</p>
    </div>
  );
}
