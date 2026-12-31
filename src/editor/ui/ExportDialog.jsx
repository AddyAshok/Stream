import { useEffect, useRef, useState } from "react";
import Dialog from "./Dialog.jsx";
import { mediaFile } from "../engine/db.js";
import { chapterText, formatOf, isVisualTrack, projectLength } from "../engine/model.js";
import { AUDIO, SAFE_ZONES } from "../engine/presets.js";
import { soundOnly } from "../engine/player.js";
import { formatTime, itemEnd } from "../engine/time.js";
import { downloadBlob, fileStamp } from "../../lib/utils.js";

/** What will be made: size, frame rate, bitrates, and the parts (Stories are cut into slides). */
export function exportPlan(project) {
  const format = formatOf(project);
  const fps = project.fps[project.mode];
  const is4K = project.use4K && format.canUse4K;
  const length = projectLength(project);
  const parts = format.splits ? Math.max(1, Math.ceil((length - 0.05) / format.maxSeconds)) : 1;
  return {
    format, fps, length,
    width: format.width * (is4K ? 2 : 1),
    height: format.height * (is4K ? 2 : 1),
    videoBitrate: (is4K ? format.bitrate4K : format.videoBitrate)[fps],
    audioBitrate: AUDIO.bitrate[project.mode],
    parts: Array.from({ length: parts }, (_, i) => ({ from: i * (format.splits ? format.maxSeconds : 0), to: format.splits ? Math.min(length, (i + 1) * format.maxSeconds) : length })),
  };
}

function emptySeconds(project, length) {
  const visual = new Set(project.tracks.filter((t) => isVisualTrack(t) && !t.hidden).map((t) => t.id));
  let covered = 0;
  let empty = 0;
  for (const item of project.items.filter((i) => visual.has(i.trackId) && i.type !== "text" && i.type !== "sticker").sort((a, b) => a.start - b.start)) {
    empty += Math.max(0, item.start - covered);
    covered = Math.max(covered, itemEnd(item));
  }
  return empty + Math.max(0, length - covered);
}

function checks(project, plan, sound) {
  const { format, length } = plan;
  const list = [];
  const add = (state, text) => list.push({ state, text });
  if (!format.maxSeconds) add("ok", `Length ${formatTime(length)}. There is no limit for this format.`);
  else if (length <= format.maxSeconds + 0.05) add("ok", `Length ${formatTime(length)}, within ${format.maxSeconds} seconds.`);
  else if (format.splits) add("ok", `Length ${formatTime(length)}. It will be cut into ${plan.parts.length} slides of up to ${format.maxSeconds} seconds.`);
  else add("warn", `Length ${formatTime(length)} is over the ${format.maxSeconds} second limit. Make it shorter, or it may be refused or cut.`);
  add("ok", `Shape: ${format.name}, ${plan.width}x${plan.height}, ${plan.fps} fps.`);
  if (!sound) add("wait", "Measuring the sound...");
  else if (sound.error) add("warn", `The sound could not be measured: ${sound.error}`);
  else if (!Number.isFinite(sound.lufs)) add("warn", "There is no sound in this video.");
  else if (project.normalize) add("ok", `Sound: ${sound.lufs.toFixed(1)} LUFS now. The export brings it close to ${AUDIO.targetLufs} LUFS.`);
  else add(Math.abs(sound.lufs - AUDIO.targetLufs) < 3 && sound.peakDb < -0.5 ? "ok" : "warn", `Sound: ${sound.lufs.toFixed(1)} LUFS, highest peak ${sound.peakDb.toFixed(1)} dB. About ${AUDIO.targetLufs} LUFS is best.`);
  const zone = SAFE_ZONES[format.id];
  if (zone) {
    const hidden = project.items.filter((i) => i.type === "text" && (i.y < zone.top || i.y > 1 - zone.bottom || i.x > 1 - zone.right)).length;
    add(hidden ? "warn" : "ok", hidden ? `${hidden} text${hidden > 1 ? "s are" : " is"} under the app's own buttons. Move them into the safe area.` : "All text is inside the safe area.");
  }
  const empty = emptySeconds(project, length);
  if (empty > 0.2) add("warn", `${empty.toFixed(1)} seconds have no picture.`);
  return list;
}

const ICONS = { ok: "✓", warn: "!", wait: "…" };

export default function ExportDialog({ project, client, onClose }) {
  const plan = exportPlan(project);
  const [sound, setSound] = useState(null);
  const [job, setJob] = useState(null); // { progress, label } | { error } | { files }
  const abort = useRef(null);
  const isBusy = job?.progress !== undefined;

  useEffect(() => {
    const stop = new AbortController();
    client.call("measure", { project: soundOnly(project) }, { signal: stop.signal }).then(setSound, (err) => err.message !== "cancelled" && setSound({ error: err.message }));
    return () => {
      stop.abort();
      abort.current?.abort();
    };
  }, [client, project]);

  async function start() {
    abort.current = new AbortController();
    const files = [];
    try {
      for (const [i, part] of plan.parts.entries()) {
        const many = plan.parts.length > 1;
        const show = (progress, label = "Starting") => setJob({ progress: (i + progress) / plan.parts.length, label: many ? `Slide ${i + 1} of ${plan.parts.length}: ${label}` : label });
        show(0);
        const result = await client.call("exportVideo", {
          project, ...part, width: plan.width, height: plan.height, fps: plan.fps, videoBitrate: plan.videoBitrate, audioBitrate: plan.audioBitrate,
          name: `export-${i}.mp4`, // replaced by the next export, so old ones do not fill the disk
        }, { onProgress: show, signal: abort.current.signal });
        const blob = await mediaFile(result);
        const clean = project.name.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "video";
        const name = `${clean}-${plan.format.id}${many ? `-${i + 1}` : ""}-${fileStamp()}.mp4`;
        files.push({ name, blob: new File([blob], name, { type: "video/mp4" }), ...result });
      }
      files.forEach((f) => downloadBlob(f.blob, f.name));
      setJob({ files });
    } catch (err) {
      setJob(err.message === "cancelled" ? null : { error: err.message });
    }
  }

  const canShare = job?.files && navigator.canShare?.({ files: job.files.map((f) => f.blob) });
  const chapters = project.mode === "youtube" && project.chapters.length ? chapterText(project, formatTime) : "";
  return (
    <Dialog title={`Export for ${plan.format.name}`} onClose={onClose} isBusy={isBusy}>
      <ul className="checklist">
        {checks(project, plan, sound).map(({ state, text }) => <li key={text} className={state}><b aria-label={{ ok: "Good", warn: "Warning", wait: "Working" }[state]}>{ICONS[state]}</b> {text}</li>)}
      </ul>
      <p className="hint">MP4 (H.264), {plan.videoBitrate / 1e6} Mbps video, AAC {plan.audioBitrate / 1000} kbps sound. About {Math.max(1, Math.round(((plan.videoBitrate + plan.audioBitrate) * plan.length) / 8e6))} MB.</p>
      {isBusy && (
        <div role="status">
          <progress max="1" value={job.progress} aria-label="Export progress" /> <p>{Math.round(job.progress * 100)}% - {job.label}</p>
          <p className="hint">Keep this tab open. You can stop at any time without losing your edits.</p>
        </div>
      )}
      {job?.error && <p className="error-text" role="alert">The export did not finish: {job.error}</p>}
      {job?.files && (
        <div role="status">
          <p>Done. The download has started.</p>
          <ul className="media-list">{job.files.map((f) => <li key={f.name}><strong>{f.name}</strong><span className="hint">{formatTime(f.seconds)}, {(f.blob.size / 1e6).toFixed(1)} MB{Number.isFinite(f.after.lufs) && `, ${f.after.lufs.toFixed(1)} LUFS`}</span><button className="btn small" type="button" onClick={() => downloadBlob(f.blob, f.name)}>Download again</button></li>)}</ul>
          {canShare && <button className="btn small" type="button" onClick={() => navigator.share({ files: job.files.map((f) => f.blob), title: project.name }).catch(() => {})}>Share the file</button>}
        </div>
      )}
      {chapters && <details><summary>Chapters for the description</summary><pre className="chapter-text">{chapters}</pre></details>}
      <footer>
        {isBusy ? <button className="btn danger" type="button" onClick={() => abort.current.abort()}>Stop</button> : <button className="btn primary" type="button" disabled={!project.items.length} onClick={start}>{job?.error ? "Try again" : job?.files ? "Export again" : "Export"}</button>}
      </footer>
    </Dialog>
  );
}
