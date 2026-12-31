import { useEffect, useRef, useState } from "react";
import { addTrack, moveItem, patchTrack, projectLength, removeTrack, snapTime, trimItem } from "../engine/model.js";
import { formatTime, itemEnd, sourceTime } from "../engine/time.js";
import { LEVEL_RATE } from "../engine/mixer.js";
import { STR } from "../../strings.js";

const LABELS = 128; // width of the track names, same as in editor.css
const SNAP_PIXELS = 8;

/** Loudness drawn over a clip. */
function Waveform({ item, levels, width }) {
  const ref = useRef(null);
  const w = Math.min(4000, Math.max(1, Math.round(width)));
  useEffect(() => {
    const ctx = ref.current.getContext("2d");
    ctx.clearRect(0, 0, w, 40);
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    for (let x = 0; x < w; x += 2) {
      const level = levels[Math.floor(sourceTime(item, (x / w) * item.duration) * LEVEL_RATE) % levels.length] || 0;
      const h = Math.min(40, 2 + Math.sqrt(level) * 60 * Math.min(1.5, item.volume));
      ctx.fillRect(x, 40 - h, 1.5, h);
    }
  }, [item, levels, w]);
  return <canvas ref={ref} className="wave" width={w} height="40" aria-hidden="true" />;
}

const nameOf = (item, media) => (item.text || item.shape || media?.name || item.type).replace(/\s+/g, " ");

function Clip({ item, media, scale, isSelected, onSelect, onDrag }) {
  const name = nameOf(item, media);
  const width = item.duration * scale;
  return (
    <div
      className={`clip ${item.type} ${isSelected ? "selected" : ""} ${media?.isMissing ? "missing" : ""}`}
      style={{ left: item.start * scale, width }}
      role="button"
      tabIndex={0}
      aria-pressed={isSelected}
      aria-label={STR.timeline.startsAtSeconds(item.isCaption ? "caption" : item.type, name, formatTime(item.start), item.duration.toFixed(1))}
      onFocus={() => onSelect(item.id)}
      onPointerDown={(e) => onDrag(e, item, "move")}
    >
      {media?.levels && width > 12 && <Waveform item={item} levels={media.levels} width={width} />}
      <span className="clip-name">{item.reverse && "◀ "}{item.speed.length > 1 ? "⤳ " : item.speed[0] !== 1 ? `${item.speed[0]}x ` : ""}{name}</span>
      {item.transition.type !== "none" && <span className="clip-transition" style={{ width: Math.min(width, item.transition.duration * scale) }} aria-hidden="true" />}
      {Object.values(item.keyframes).flat().map((k, i) => <span key={i} className="clip-key" style={{ left: k.t * scale }} aria-hidden="true">◆</span>)}
      <span className="clip-edge left" aria-hidden="true" onPointerDown={(e) => onDrag(e, item, "left")} />
      <span className="clip-edge right" aria-hidden="true" onPointerDown={(e) => onDrag(e, item, "right")} />
    </div>
  );
}

export default function Timeline({ project, media, time, scale, snap, selectedId, onSelect, onSeek, edit, extraTrack }) {
  const scroller = useRef(null);
  const drags = useRef(0);
  const [snapLine, setSnapLine] = useState(null);
  const length = projectLength(project);
  const width = Math.max(600, (length + 10) * scale);

  // Keep the playhead in view while playing.
  useEffect(() => {
    const box = scroller.current;
    const x = LABELS + time * scale;
    if (x > box.scrollLeft + box.clientWidth - 20 || x < box.scrollLeft + LABELS) box.scrollLeft = Math.max(0, x - box.clientWidth / 3);
  }, [Math.floor(time * scale / 40), scale]);

  function drag(e, item, kind) {
    if (e.button) return;
    e.stopPropagation();
    onSelect(item.id);
    const key = `drag-${++drags.current}`;
    const startX = e.clientX;
    const from = scroller.current.scrollLeft;
    const mediaLength = media.find((m) => m.id === item.mediaId)?.duration;
    let moved = false;
    const place = (at) => (snap ? snapTime(project, at, { ignoreId: item.id, playhead: time, reach: SNAP_PIXELS / scale }) : at);
    const move = (ev) => {
      if (!moved && Math.abs(ev.clientX - startX) < 4 && kind === "move" && Math.abs(ev.clientY - e.clientY) < 12) return;
      moved = true;
      const by = (ev.clientX - startX + scroller.current.scrollLeft - from) / scale;
      if (kind !== "move") {
        const wanted = (kind === "left" ? item.start : itemEnd(item)) + by;
        const at = place(wanted);
        setSnapLine(at === wanted ? null : at);
        return edit((p) => trimItem(p, item.id, kind, at, mediaLength), key);
      }
      const start = item.start + by;
      const [byStart, byEnd] = [place(start) - start, place(start + item.duration) - start - item.duration];
      const nudge = !byEnd || (byStart && Math.abs(byStart) <= Math.abs(byEnd)) ? byStart : byEnd;
      setSnapLine(nudge ? (nudge === byStart ? start + nudge : start + nudge + item.duration) : null);
      const trackId = document.elementsFromPoint(ev.clientX, ev.clientY).find((el) => el.dataset?.track)?.dataset.track || item.trackId;
      edit((p) => moveItem(p, item.id, start + nudge, trackId), key);
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      setSnapLine(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  }

  function scrub(e) {
    if (e.button) return;
    const box = scroller.current;
    const seek = (ev) => onSeek((ev.clientX - box.getBoundingClientRect().left + box.scrollLeft - LABELS) / scale);
    seek(e);
    const stop = () => {
      window.removeEventListener("pointermove", seek);
      window.removeEventListener("pointerup", stop);
    };
    window.addEventListener("pointermove", seek);
    window.addEventListener("pointerup", stop);
  }

  const step = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600].find((s) => s * scale >= 60) || 1200;
  return (
    <div className="timeline" ref={scroller} role="region" aria-label={STR.timeline.timeline}>
      <div className="timeline-inner" style={{ width: width + LABELS }}>
        <div className="ruler" onPointerDown={scrub}>
          <div className="track-label ruler-label">{formatTime(time)}</div>
          {Array.from({ length: Math.ceil(width / scale / step) }, (_, i) => <span key={i} className="tick" style={{ left: LABELS + i * step * scale }}>{formatTime(i * step)}</span>)}
          {project.chapters.map((c) => <span key={c.id} className="chapter-mark" style={{ left: LABELS + c.t * scale }} title={c.title}>⚑ {c.title}</span>)}
        </div>
        {[...project.tracks].reverse().map((track) => (
          <div key={track.id} className={`track ${track.hidden || track.muted ? "off" : ""}`} data-track={track.id}>
            <div className="track-label">
              <span>{track.name}</span>
              {track.kind !== "text" && track.kind !== "overlay" && (
                <button type="button" aria-pressed={Boolean(track.muted)} aria-label={STR.timeline.track(track.muted ? STR.common.unmute : STR.common.mute, track.name)} onClick={() => edit((p) => patchTrack(p, track.id, { muted: !track.muted }))}>{track.muted ? "🔇" : "🔊"}</button>
              )}
              {track.kind !== "audio" && (
                <button type="button" aria-pressed={Boolean(track.hidden)} aria-label={STR.timeline.track(track.hidden ? STR.timeline.show : STR.timeline.hide, track.name)} onClick={() => edit((p) => patchTrack(p, track.id, { hidden: !track.hidden }))}>{track.hidden ? "🚫" : "👁"}</button>
              )}
              {!project.items.some((i) => i.trackId === track.id) && project.tracks.filter((t) => t.kind === track.kind).length > 1 && (
                <button type="button" aria-label={STR.timeline.removeTrack(track.name)} onClick={() => edit((p) => removeTrack(p, track.id))}>✕</button>
              )}
            </div>
            <div className="track-lane" style={{ width }} data-track={track.id} onPointerDown={(e) => { onSelect(""); scrub(e); }}>
              {project.items.filter((i) => i.trackId === track.id).map((item) => (
                <Clip key={item.id} item={item} media={media.find((m) => m.id === item.mediaId)} scale={scale} isSelected={item.id === selectedId} onSelect={onSelect} onDrag={drag} />
              ))}
            </div>
          </div>
        ))}
        {extraTrack?.(width)}
        {snapLine !== null && <div className="snap-line" style={{ left: LABELS + snapLine * scale }} />}
        <div className="playhead" style={{ left: LABELS + time * scale }} />
      </div>
      <div className="add-tracks">
        <span className="hint">{STR.timeline.addAnEmptyRow}</span>
        {["video", "overlay", "text", "audio"].map((kind) => <button key={kind} className="btn small" type="button" onClick={() => edit((p) => addTrack(p, kind))}>{kind[0].toUpperCase() + kind.slice(1)}</button>)}
      </div>
    </div>
  );
}
