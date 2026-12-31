import { useState } from "react";
import { Check, FileButton, Select, Slider } from "./fields.jsx";
import { fromSrt, newCaption, toSrt } from "../engine/captions.js";
import { addItem, chapterText, createItem, patchItem, projectLength, shiftAll } from "../engine/model.js";
import { TRACKS } from "../engine/music.js";
import { CAPTION_STYLES, LAYOUTS, SHAPES, STICKERS } from "../engine/presets.js";
import { formatTime, itemEnd } from "../engine/time.js";
import { createId, downloadBlob } from "../../lib/utils.js";

const TITLES = [
  ["Plain title", { text: "Your title", size: 0.09 }],
  ["Big and bold", { text: "BIG TITLE", font: "Impact", size: 0.15, outlineWidth: 10, animIn: "pop" }],
  ["Name tag", { text: "Name\nJob title", size: 0.045, align: "left", x: 0.5, y: 0.8, box: 80, boxColor: "#0d1417", animIn: "slideLeft" }],
  ["Typewriter", { text: "Typed out letter by letter", font: "Courier New", size: 0.055, animIn: "typewriter" }],
  ["Word by word", { text: "Every word pops in", size: 0.09, animIn: "words", outlineWidth: 8 }],
  ["Bounce", { text: "Look at this!", font: "Arial Black", size: 0.08, color: "#ffe14d", animIn: "bounce", outlineWidth: 10 }],
];

function MediaPanel({ library, project, addToTimeline, onImport, onDelete }) {
  return (
    <>
      <FileButton label="Add video, sound or image" accept="video/*,audio/*,image/*,.mkv,.m4a,.cube" multiple className="primary" onFiles={(files) => onImport(files)} />
      <p className="hint">New files go on the timeline. Files stay on this computer. Nothing is uploaded.</p>
      <ul className="media-list">
        {library.media.filter((m) => m.kind !== "mask").map((m) => {
          const isUsed = project.items.some((i) => i.mediaId === m.id || i.color.lutId === m.id);
          return (
            <li key={m.id}>
              <strong>{m.name}</strong>
              <span className="hint">{[m.kind, m.width && `${m.width}x${m.height}`, m.duration && formatTime(m.duration), m.proxy && "preview copy"].filter(Boolean).join(", ")}{m.isMissing && " - the file is missing"}</span>
              <span className="setting-row">
                {m.kind !== "lut" && <button className="btn small" type="button" aria-label={`Add ${m.name} to the timeline`} onClick={() => addToTimeline(m)}>Add</button>}
                {m.kind === "video" && !m.proxy && <button className="btn small" type="button" onClick={() => library.makeProxy(m)} title="A small copy for a smoother preview. The export still uses the original.">Preview copy</button>}
                {!isUsed && <button className="btn small" type="button" aria-label={`Delete ${m.name}`} onClick={() => onDelete(m)}>Delete</button>}
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function CaptionsPanel({ project, time, insert, edit, onCaptions, isBusy, onError }) {
  const [style, setStyle] = useState(project.mode === "instagram" ? "Bold highlight" : "Clean");
  const [perCaption, setPerCaption] = useState(project.mode === "instagram" ? 3 : 8);
  const [model, setModel] = useState("base");
  const [language, setLanguage] = useState("");
  const captions = project.items.filter((i) => i.isCaption).sort((a, b) => a.start - b.start);
  const replaceAll = (items) => edit((p) => items.reduce(addItem, { ...p, items: p.items.filter((i) => !i.isCaption) }));
  return (
    <>
      <Select label="Style" value={style} options={CAPTION_STYLES.map(([n]) => [n, n])} onChange={setStyle} />
      <Slider label="Words in one caption" value={perCaption} min={1} max={12} onChange={setPerCaption} />
      <Select label="Language" value={language} options={[["", "Find automatically"], ["english", "English"], ["hindi", "Hindi"], ["urdu", "Urdu"], ["bengali", "Bengali"], ["tamil", "Tamil"], ["telugu", "Telugu"], ["marathi", "Marathi"], ["gujarati", "Gujarati"], ["punjabi", "Punjabi"], ["spanish", "Spanish"], ["french", "French"], ["german", "German"], ["arabic", "Arabic"]]} onChange={setLanguage} />
      <Select label="Speech tool" value={model} options={[["base", "Better (about 80 MB, once)"], ["tiny", "Faster (about 45 MB, once)"]]} onChange={setModel} />
      <button className="btn primary" type="button" disabled={isBusy || !project.items.length} onClick={() => onCaptions({ style, perCaption, model, language })}>Make captions automatically</button>
      <p className="hint">The speech is read on this computer. Check the text: names and mixed languages can be wrong. New captions replace the current ones.</p>
      <div className="setting-row">
        <button className="btn small" type="button" onClick={() => insert(newCaption(style, time))}>Add one by hand</button>
        <FileButton label="Open .srt" accept=".srt,.vtt" onFiles={async ([file]) => { try { replaceAll(fromSrt(await file.text(), style)); } catch (err) { onError(err.message); } }} />
        {captions.length > 0 && <button className="btn small" type="button" onClick={() => downloadBlob(new Blob([toSrt(project)], { type: "text/plain" }), `${project.name}.srt`)}>Save .srt</button>}
      </div>
      {captions.length > 0 && <p className="hint">{captions.length} captions. Click one on the timeline to change its text, time or style.</p>}
    </>
  );
}

function MusicPanel({ library, project, time, insert, onMusic, isBusy }) {
  return (
    <>
      <p className="hint">These tracks are made by this app, so they are free to use anywhere. The music gets quieter when someone speaks.</p>
      <ul className="media-list">
        {TRACKS.map((track) => (
          <li key={track.name}>
            <strong>{track.name}</strong><span className="hint">{track.mood}, {track.bpm} BPM</span>
            <button className="btn small" type="button" disabled={isBusy} aria-label={`Add music ${track.name}`} onClick={() => onMusic(track)}>Add</button>
          </li>
        ))}
      </ul>
      <FileButton
        label="Use my own music"
        accept="audio/*"
        onFiles={async ([file]) => {
          const m = await library.add(file);
          if (m) insert(createItem("audio", { mediaId: m.id, start: time, duration: Math.min(m.duration, Math.max(5, projectLength(project) - time)), isMusic: true, duck: 60, volume: 0.35, fadeOut: 2 }));
        }}
      />
      <p className="hint">Use only music you have the right to use, or YouTube and Instagram may mute the video.</p>
    </>
  );
}

function LayoutPanel({ project, time, edit, insertAll }) {
  const shown = project.items.filter((i) => (i.type === "video" || i.type === "image") && time >= i.start && time < itemEnd(i));
  const apply = (boxes) => edit((p) => boxes.reduce((next, { radius = 0, ...box }, k) => (shown[k] ? patchItem(next, shown[k].id, { ...box, radius, scale: 1, fit: boxes.length > 1 ? "cover" : shown[k].fit }) : next), p));
  const card = (start, duration, text, extra = {}) => [
    createItem("shape", { start, duration, shape: "rect", fill: "#0d1417", w: 1, h: 4, transition: { type: "dissolve", duration: 0.4 } }),
    createItem("text", { start, duration, text, size: 0.1, animIn: "pop", ...extra }),
  ];
  const end = projectLength(project);
  return (
    <>
      <h3>Split screen and picture in picture</h3>
      <p className="hint">{shown.length} picture{shown.length === 1 ? "" : "s"} at the playhead. For two or more, put clips on different tracks at the same time.</p>
      <div className="chips">{LAYOUTS.map(([name, boxes]) => <button key={name} className="btn small" type="button" disabled={shown.length < Math.min(2, boxes.length)} onClick={() => apply(boxes)}>{name}</button>)}</div>
      <h3>Templates</h3>
      <div className="chips">
        <button className="btn small" type="button" onClick={() => edit((p) => card(0, 3, p.name || "Your title").reduce(addItem, shiftAll(p, 3)))}>Intro (3 s)</button>
        <button className="btn small" type="button" onClick={() => insertAll(card(end, 4, project.mode === "youtube" ? "Thanks for watching" : "Follow for more"))}>Outro (4 s)</button>
        {project.mode === "youtube" && (
          <button
            className="btn small"
            type="button"
            onClick={() => insertAll([
              ...card(end, 20, "Watch next", { y: 0.14, size: 0.08 }),
              createItem("shape", { start: end, duration: 20, fill: "#21313a", x: 0.29, y: 0.55, w: 0.36, h: 0.36, radius: 4 }),
              createItem("shape", { start: end, duration: 20, fill: "#21313a", x: 0.71, y: 0.55, w: 0.36, h: 0.36, radius: 4 }),
            ])}
          >
            End screen (20 s)
          </button>
        )}
      </div>
      {project.mode === "youtube" && <p className="hint">In YouTube Studio, place your video and subscribe buttons on the empty boxes of the end screen.</p>}
    </>
  );
}

function ChaptersPanel({ project, time, edit, onNotice }) {
  const list = [...project.chapters].sort((a, b) => a.t - b.t);
  const text = chapterText(project, formatTime);
  const set = (id, patch, key) => edit((p) => ({ ...p, chapters: p.chapters.map((c) => (c.id === id ? { ...c, ...patch } : c)) }), key);
  const gaps = list.map((c, i) => (list[i + 1]?.t ?? projectLength(project)) - c.t);
  return (
    <>
      <button className="btn small" type="button" onClick={() => edit((p) => ({ ...p, chapters: [...p.chapters, { id: createId(6), t: time, title: `Chapter ${p.chapters.length + 1}` }] }))}>Add a chapter at {formatTime(time)}</button>
      {list.map((c) => (
        <div key={c.id} className="field-row">
          <button className="btn small" type="button" aria-label={`Move ${c.title} to the playhead`} title="Move to the playhead" onClick={() => set(c.id, { t: time })}>{formatTime(c.t)}</button>
          <input aria-label="Chapter title" value={c.title} onChange={(e) => set(c.id, { title: e.target.value }, `chapter-${c.id}`)} />
          <button className="btn small" type="button" aria-label={`Delete ${c.title}`} onClick={() => edit((p) => ({ ...p, chapters: p.chapters.filter((x) => x.id !== c.id) }))}>✕</button>
        </div>
      ))}
      {list.length > 0 && (
        <>
          <pre className="chapter-text">{text}</pre>
          <button className="btn small" type="button" onClick={() => navigator.clipboard.writeText(text).then(() => onNotice("Chapters copied. Paste them into the YouTube description."), () => onNotice("Copying was blocked. Select the text and copy it."))}>Copy for the description</button>
          {(text.split("\n").length < 3 || gaps.some((g) => g < 10)) && <p className="notice">YouTube shows chapters only with at least 3 of them, each 10 seconds or longer.</p>}
        </>
      )}
    </>
  );
}

const TABS = [["media", "Media"], ["text", "Text"], ["captions", "Captions"], ["stickers", "Stickers"], ["music", "Music"], ["layout", "Layout"], ["chapters", "Chapters"]];

/** Everything that can be added to the video. */
export default function Panels(props) {
  const { project, time, insert, edit } = props;
  const [tab, setTab] = useState("media");
  const tabs = TABS.filter(([id]) => id !== "chapters" || project.mode === "youtube");
  const current = tabs.some(([id]) => id === tab) ? tab : "media";
  return (
    <section className="panel-box" aria-label="Add to the video">
      <div className="panel-tabs" role="tablist" aria-label="Tools">
        {tabs.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={current === id} onClick={() => setTab(id)}>{label}</button>)}
      </div>
      <div className="panel-body" role="tabpanel" aria-label={current}>
        {current === "media" && <MediaPanel {...props} />}
        {current === "text" && (
          <div className="chips">{TITLES.map(([name, look]) => <button key={name} className="btn small" type="button" onClick={() => insert(createItem("text", { start: time, duration: 4, ...look }))}>{name}</button>)}</div>
        )}
        {current === "captions" && <CaptionsPanel key={project.mode} {...props} />}
        {current === "stickers" && (
          <>
            <div className="chips stickers">{STICKERS.map((s) => <button key={s} className="btn small" type="button" aria-label={`Add sticker ${s}`} onClick={() => insert(createItem("sticker", { start: time, duration: 3, text: s }))}>{s}</button>)}</div>
            <h3>Shapes</h3>
            <div className="chips">{SHAPES.map(([shape, name]) => <button key={shape} className="btn small" type="button" onClick={() => insert(createItem("shape", { start: time, duration: 4, shape }))}>{name}</button>)}</div>
            <p className="hint">For your own logo or picture, add an image under Media.</p>
          </>
        )}
        {current === "music" && <MusicPanel {...props} />}
        {current === "layout" && <LayoutPanel {...props} />}
        {current === "chapters" && <ChaptersPanel {...props} />}
        {current === "media" && (
          <div className="project-settings">
            <Check label="Even out the loudness on export (-14 LUFS)" checked={project.normalize} onChange={(normalize) => edit((p) => ({ ...p, normalize }))} />
            <label className="field color-field">Background color<input type="color" value={project.background} onChange={(e) => edit((p) => ({ ...p, background: e.target.value }), "background")} /></label>
          </div>
        )}
      </div>
    </section>
  );
}
