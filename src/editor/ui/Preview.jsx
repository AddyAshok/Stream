import { useEffect, useRef, useState } from "react";
import { formatOf, isVisualTrack, projectLength, setValue } from "../engine/model.js";
import { SAFE_ZONES } from "../engine/presets.js";
import { clamp, formatTime, itemEnd, valueAt } from "../engine/time.js";
import { STR } from "../../strings.js";

const PREVIEW_SHORT_SIDE = 540; // the export always uses full quality

/** Areas that the app covers with its own buttons, and the YouTube end screen. */
function Guides({ format, project, time, isOn }) {
  if (!isOn) return null;
  const zone = SAFE_ZONES[format.id];
  if (zone) {
    return (
      <div className="guides" aria-hidden="true">
        <span style={{ inset: `0 0 auto 0`, height: `${zone.top * 100}%` }}>{STR.preview.coveredByTheApp}</span>
        <span style={{ inset: `auto 0 0 0`, height: `${zone.bottom * 100}%` }}>{STR.preview.coveredByTheApp}</span>
        <span style={{ top: `${zone.top * 100}%`, bottom: `${zone.bottom * 100}%`, right: 0, width: `${zone.right * 100}%` }} />
      </div>
    );
  }
  const isEnd = format.id === "youtube" && time >= projectLength(project) - 20;
  return <div className="guides" aria-hidden="true">{isEnd ? <i style={{ inset: "8% 6% 14%" }}>{STR.preview.endScreenZoneLast20}</i> : <i style={{ inset: "5%" }} />}</div>;
}

/** Rough drawing of the phone app around the video. */
const PhoneOverlay = ({ format }) => (
  <div className={`phone-ui ${format.id}`} aria-hidden="true">
    {format.id === "stories" && <b className="story-bar" />}
    <span className="phone-user"><i /> {STR.preview.yourAccount}</span>
    {format.id !== "stories" && <span className="phone-actions">♡<br />💬<br />➤</span>}
    <span className="phone-caption">{format.id === "stories" ? STR.preview.sendMessage : STR.preview.yourCaptionShowsHere}</span>
  </div>
);

export default function Preview({ player, project, time, isPlaying, selected, onSelect, edit, overlay }) {
  const canvasRef = useRef(null);
  const areaRef = useRef(null);
  const [area, setArea] = useState({ width: 0, height: 0 });
  const [guides, setGuides] = useState(true);
  const [phone, setPhone] = useState(false);
  const format = formatOf(project);
  const fps = project.fps[project.mode];
  const ratio = format.width / format.height;
  const isUpright = ratio <= 1;
  const showPhone = phone && project.mode === "instagram";
  const small = PREVIEW_SHORT_SIDE / Math.min(format.width, format.height);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setArea({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(areaRef.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => player.setCanvas(canvasRef.current), [player, format.width, format.height]);

  const height = Math.max(40, Math.min(area.height - (showPhone ? 24 : 0), area.width / ratio));

  /** Click picks the top picture or text; dragging moves it. */
  function handlePointerDown(e) {
    const box = canvasRef.current.getBoundingClientRect();
    const [px, py] = [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height];
    const order = project.tracks.filter((t) => isVisualTrack(t) && !t.hidden).map((t) => t.id);
    const hit = project.items
      .filter((i) => order.includes(i.trackId) && time >= i.start && time < itemEnd(i))
      .sort((a, b) => order.indexOf(b.trackId) - order.indexOf(a.trackId))
      .find((i) => {
        const local = time - i.start;
        const scale = valueAt(i, "scale", local);
        const h = i.type === "sticker" ? i.h * ratio : i.type === "shape" ? i.h * ratio * 0.5625 : i.h;
        return Math.abs(px - valueAt(i, "x", local)) <= (i.w * scale) / 2 && Math.abs(py - valueAt(i, "y", local)) <= (h * scale) / 2;
      });
    if (!hit) return onSelect("");
    onSelect(hit.id);
    const from = [valueAt(hit, "x", time - hit.start), valueAt(hit, "y", time - hit.start)];
    const key = `move-${hit.id}-${e.timeStamp}`;
    const near = (v) => (Math.abs(v - 0.5) < 0.012 ? 0.5 : v); // snaps to the middle
    const move = (ev) => {
      const [dx, dy] = [(ev.clientX - e.clientX) / box.width, (ev.clientY - e.clientY) / box.height];
      if (Math.abs(dx) + Math.abs(dy) < 0.006) return;
      edit((p) => setValue(setValue(p, hit.id, "x", near(clamp(from[0] + dx, -0.5, 1.5)), time), hit.id, "y", near(clamp(from[1] + dy, -0.5, 1.5)), time), key);
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  }

  return (
    <section className="preview-pane" aria-label={STR.common.preview}>
      <div className="preview-area" ref={areaRef}>
        <div className={`preview-frame ${showPhone ? "phone" : ""}`} style={{ width: height * ratio, height }}>
          <canvas ref={canvasRef} width={Math.round(format.width * small)} height={Math.round(format.height * small)} aria-label={STR.preview.videoPreviewAt(formatTime(time), selected ? STR.preview.selected(selected.type) : "")} role="img" onPointerDown={handlePointerDown} />
          {overlay}
          <Guides format={format} project={project} time={time} isOn={guides && !showPhone} />
          {showPhone && <PhoneOverlay format={format} />}
        </div>
      </div>
      <div className="transport" role="group" aria-label={STR.preview.playback}>
        <button className="btn small" type="button" aria-label={STR.preview.goToTheStart} onClick={() => player.seek(0)}>⏮</button>
        <button className="btn small" type="button" aria-label={STR.preview.oneFrameBack} onClick={() => player.seek(time - 1 / fps)}>◀|</button>
        <button className="btn small primary" type="button" aria-label={isPlaying ? STR.common.pause : STR.common.play} onClick={player.toggle}>{isPlaying ? "❚❚" : "▶"}</button>
        <button className="btn small" type="button" aria-label={STR.preview.oneFrameForward} onClick={() => player.seek(time + 1 / fps)}>|▶</button>
        <span className="timer">{formatTime(time, fps)} / {formatTime(projectLength(project), fps)}</span>
        <label className="check"><input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} />{STR.preview.safeArea}</label>
        {project.mode === "instagram" && isUpright && <label className="check"><input type="checkbox" checked={phone} onChange={(e) => setPhone(e.target.checked)} />{STR.preview.phoneView}</label>}
      </div>
    </section>
  );
}
