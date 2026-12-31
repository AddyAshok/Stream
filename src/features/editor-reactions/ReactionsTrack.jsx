import { useRef, useState } from "react";
import { formatTime } from "../../editor/engine/time.js";
import { EMOJIS } from "./catalog.js";
import { reactionKeys } from "./useReactions.js";
import css from "./reactions.module.css";

export const DRAG_TYPE = "application/x-reaction";

/** The row under the other tracks. Markers move by dragging or with the arrow keys, frame by frame. */
export default function ReactionsTrack({ reactions, width, scale, time, length, fps, onSelect }) {
  const [isClosed, setIsClosed] = useState(false);
  const [isOver, setIsOver] = useState(false);
  const laneRef = useRef(null);
  const drags = useRef(0);
  const { list, selectedId } = reactions;
  const onFrame = (at) => Math.round(Math.min(Math.max(0, at), Math.max(0, length - 1 / fps)) * fps) / fps;
  const timeAt = (clientX) => onFrame((clientX - laneRef.current.getBoundingClientRect().left) / scale);

  function drag(e, r) {
    if (e.button) return;
    e.stopPropagation();
    onSelect(r.id);
    const key = `drag-${r.id}-${++drags.current}`;
    const grip = e.clientX - laneRef.current.getBoundingClientRect().left - r.time * scale;
    let moved = false;
    const move = (ev) => {
      if (!moved && Math.abs(ev.clientX - e.clientX) < 4) return;
      moved = true;
      reactions.patch(r.id, { time: timeAt(ev.clientX - grip) }, key);
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  }

  function handleKey(e, r) {
    const removeIt = () => {
      reactions.remove(r.id);
      laneRef.current.focus(); // so that Ctrl+Z still means the reactions
    };
    if (reactionKeys(e, reactions, { onRemove: removeIt })) return;
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (step) reactions.patch(r.id, { time: onFrame(r.time + (step * (e.shiftKey ? fps : 1)) / fps) }, `keys-${r.id}`);
    else if (e.key === "Enter" || e.key === " ") onSelect(r.id);
    else return;
    e.preventDefault();
    e.stopPropagation();
  }

  const drop = (e) => {
    setIsOver(false);
    const emoji = e.dataTransfer.getData(DRAG_TYPE);
    if (!emoji) return;
    e.preventDefault();
    reactions.add({ ...reactions.defaults, emoji, time: timeAt(e.clientX) });
    onSelect(null);
  };

  return (
    <div className={`${css.track} ${isClosed ? css.closed : ""}`} role="group" aria-label="Reactions track">
      <div className="track-label">
        <span>Reactions{list.length > 0 && ` (${list.length})`}</span>
        <button type="button" aria-expanded={!isClosed} aria-label={isClosed ? "Expand the Reactions track" : "Collapse the Reactions track"} onClick={() => setIsClosed(!isClosed)}>{isClosed ? "▸" : "▾"}</button>
      </div>
      <div
        ref={laneRef}
        className={`${css.lane} ${isOver ? css.over : ""}`}
        style={{ width }}
        tabIndex={-1}
        onKeyDown={(e) => e.target === laneRef.current && reactionKeys(e, reactions)}
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
          e.preventDefault();
          setIsOver(true);
        }}
        onDragLeave={() => setIsOver(false)}
        onDrop={drop}
      >
        {list.map((r) => (
          <div
            key={r.id}
            data-marker={r.id}
            className={`${css.marker} ${r.id === selectedId ? css.selected : ""}`}
            style={{ left: r.time * scale, width: Math.max(isClosed ? 4 : 24, r.duration * scale) }}
            role="button"
            tabIndex={isClosed ? -1 : 0}
            aria-pressed={r.id === selectedId}
            aria-label={`${EMOJIS[r.emoji].label} at ${formatTime(r.time, fps)}, ${r.duration} seconds`}
            onPointerDown={(e) => drag(e, r)}
            onKeyDown={(e) => handleKey(e, r)}
          >
            {!isClosed && r.emoji}
          </div>
        ))}
        <i className={css.playhead} style={{ left: time * scale }} aria-hidden="true" />
      </div>
    </div>
  );
}
