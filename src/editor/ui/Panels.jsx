import { useState } from "react";
import { Check, FileButton, Select, Slider } from "./fields.jsx";
import { fromSrt, newCaption, toSrt } from "../engine/captions.js";
import { addItem, chapterText, createItem, patchItem, projectLength, shiftAll } from "../engine/model.js";
import { TRACKS } from "../engine/music.js";
import { CAPTION_STYLES, LAYOUTS, SHAPES, STICKERS } from "../engine/presets.js";
import { formatTime, itemEnd } from "../engine/time.js";
import { createId, downloadBlob } from "../../lib/utils.js";
import { STR } from "../../strings.js";

const TITLES = [
  [STR.panels.plainTitle, { text: STR.panels.yourTitle, size: 0.09 }],
  [STR.panels.bigAndBold, { text: "BIG TITLE", font: "Impact", size: 0.15, outlineWidth: 10, animIn: "pop" }],
  [STR.panels.nameTag, { text: STR.panels.nameJobTitle, size: 0.045, align: "left", x: 0.5, y: 0.8, box: 80, boxColor: "#0d1417", animIn: "slideLeft" }],
  [STR.panels.typewriter, { text: STR.panels.typedOutLetterByLetter, font: "Courier New", size: 0.055, animIn: "typewriter" }],
  [STR.panels.wordByWord, { text: STR.panels.everyWordPopsIn, size: 0.09, animIn: "words", outlineWidth: 8 }],
  [STR.panels.bounce, { text: STR.panels.lookAtThis, font: "Arial Black", size: 0.08, color: "#ffe14d", animIn: "bounce", outlineWidth: 10 }],
];

function MediaPanel({ library, project, addToTimeline, onImport, onDelete }) {
  return (
    <>
      <FileButton label={STR.panels.addVideoSoundOrImage} accept="video/*,audio/*,image/*,.mkv,.m4a,.cube" multiple className="primary" onFiles={(files) => onImport(files)} />
      <p className="hint">{STR.panels.newFilesGoOnThe}</p>
      <ul className="media-list">
        {library.media.filter((m) => m.kind !== "mask").map((m) => {
          const isUsed = project.items.some((i) => i.mediaId === m.id || i.color.lutId === m.id);
          return (
            <li key={m.id}>
              <strong>{m.name}</strong>
              <span className="hint">{[m.kind, m.width && `${m.width}x${m.height}`, m.duration && formatTime(m.duration), m.proxy && STR.panels.previewCopy].filter(Boolean).join(", ")}{m.isMissing && STR.panels.theFileIsMissing}</span>
              <span className="setting-row">
                {m.kind !== "lut" && <button className="btn small" type="button" aria-label={STR.panels.addToTheTimeline(m.name)} onClick={() => addToTimeline(m)}>{STR.common.add}</button>}
                {m.kind === "video" && !m.proxy && <button className="btn small" type="button" onClick={() => library.makeProxy(m)} title={STR.panels.aSmallCopyForA}>{STR.panels.previewCopy2}</button>}
                {!isUsed && <button className="btn small" type="button" aria-label={STR.common.deleteLabel2(m.name)} onClick={() => onDelete(m)}>{STR.common.deleteLabel}</button>}
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function CaptionsPanel({ project, time, insert, edit, onCaptions, isBusy, onError }) {
  const [style, setStyle] = useState(project.mode === "instagram" ? STR.panels.boldHighlight : STR.panels.clean);
  const [perCaption, setPerCaption] = useState(project.mode === "instagram" ? 3 : 8);
  const [model, setModel] = useState("base");
  const [language, setLanguage] = useState("");
  const captions = project.items.filter((i) => i.isCaption).sort((a, b) => a.start - b.start);
  const replaceAll = (items) => edit((p) => items.reduce(addItem, { ...p, items: p.items.filter((i) => !i.isCaption) }));
  return (
    <>
      <Select label={STR.panels.style} value={style} options={CAPTION_STYLES.map(([n]) => [n, n])} onChange={setStyle} />
      <Slider label={STR.panels.wordsInOneCaption} value={perCaption} min={1} max={12} onChange={setPerCaption} />
      <Select label={STR.panels.language} value={language} options={[["", STR.panels.findAutomatically], ["english", STR.panels.english], ["hindi", STR.panels.hindi], ["urdu", STR.panels.urdu], ["bengali", STR.panels.bengali], ["tamil", STR.panels.tamil], ["telugu", STR.panels.telugu], ["marathi", STR.panels.marathi], ["gujarati", STR.panels.gujarati], ["punjabi", STR.panels.punjabi], ["spanish", STR.panels.spanish], ["french", STR.panels.french], ["german", STR.panels.german], ["arabic", STR.panels.arabic]]} onChange={setLanguage} />
      <Select label={STR.panels.speechTool} value={model} options={[["base", STR.panels.betterAbout80MbOnce], ["tiny", STR.panels.fasterAbout45MbOnce]]} onChange={setModel} />
      <button className="btn primary" type="button" disabled={isBusy || !project.items.length} onClick={() => onCaptions({ style, perCaption, model, language })}>{STR.panels.makeCaptionsAutomatically}</button>
      <p className="hint">{STR.panels.theSpeechIsReadOn}</p>
      <div className="setting-row">
        <button className="btn small" type="button" onClick={() => insert(newCaption(style, time))}>{STR.panels.addOneByHand}</button>
        <FileButton label={STR.panels.openSrt} accept=".srt,.vtt" onFiles={async ([file]) => { try { replaceAll(fromSrt(await file.text(), style)); } catch (err) { onError(err.message); } }} />
        {captions.length > 0 && <button className="btn small" type="button" onClick={() => downloadBlob(new Blob([toSrt(project)], { type: "text/plain" }), `${project.name}.srt`)}>{STR.panels.saveSrt}</button>}
      </div>
      {captions.length > 0 && <p className="hint">{captions.length} {STR.panels.captionsClickOneOnThe}</p>}
    </>
  );
}

function MusicPanel({ library, project, time, insert, onMusic, isBusy }) {
  return (
    <>
      <p className="hint">{STR.panels.theseTracksAreMadeBy}</p>
      <ul className="media-list">
        {TRACKS.map((track) => (
          <li key={track.name}>
            <strong>{track.name}</strong><span className="hint">{track.mood}, {track.bpm} {STR.panels.bpm}</span>
            <button className="btn small" type="button" disabled={isBusy} aria-label={STR.panels.addMusic(track.name)} onClick={() => onMusic(track)}>{STR.common.add}</button>
          </li>
        ))}
      </ul>
      <FileButton
        label={STR.panels.useMyOwnMusic}
        accept="audio/*"
        onFiles={async ([file]) => {
          const m = await library.add(file);
          if (m) insert(createItem("audio", { mediaId: m.id, start: time, duration: Math.min(m.duration, Math.max(5, projectLength(project) - time)), isMusic: true, duck: 60, volume: 0.35, fadeOut: 2 }));
        }}
      />
      <p className="hint">{STR.panels.useOnlyMusicYouHave}</p>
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
      <h3>{STR.panels.splitScreenAndPictureIn}</h3>
      <p className="hint">{shown.length} {STR.panels.picture}{shown.length === 1 ? "" : "s"} {STR.panels.atThePlayheadForTwo}</p>
      <div className="chips">{LAYOUTS.map(([name, boxes]) => <button key={name} className="btn small" type="button" disabled={shown.length < Math.min(2, boxes.length)} onClick={() => apply(boxes)}>{name}</button>)}</div>
      <h3>{STR.panels.templates}</h3>
      <div className="chips">
        <button className="btn small" type="button" onClick={() => edit((p) => card(0, 3, p.name || STR.panels.yourTitle).reduce(addItem, shiftAll(p, 3)))}>{STR.panels.intro3S}</button>
        <button className="btn small" type="button" onClick={() => insertAll(card(end, 4, project.mode === "youtube" ? STR.panels.thanksForWatching : STR.panels.followForMore))}>{STR.panels.outro4S}</button>
        {project.mode === "youtube" && (
          <button
            className="btn small"
            type="button"
            onClick={() => insertAll([
              ...card(end, 20, STR.panels.watchNext, { y: 0.14, size: 0.08 }),
              createItem("shape", { start: end, duration: 20, fill: "#21313a", x: 0.29, y: 0.55, w: 0.36, h: 0.36, radius: 4 }),
              createItem("shape", { start: end, duration: 20, fill: "#21313a", x: 0.71, y: 0.55, w: 0.36, h: 0.36, radius: 4 }),
            ])}
          >
            {STR.panels.endScreen20S}
          </button>
        )}
      </div>
      {project.mode === "youtube" && <p className="hint">{STR.panels.inYoutubeStudioPlaceYour}</p>}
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
      <button className="btn small" type="button" onClick={() => edit((p) => ({ ...p, chapters: [...p.chapters, { id: createId(6), t: time, title: STR.panels.chapter(p.chapters.length + 1) }] }))}>{STR.panels.addAChapterAt} {formatTime(time)}</button>
      {list.map((c) => (
        <div key={c.id} className="field-row">
          <button className="btn small" type="button" aria-label={STR.panels.moveToThePlayhead(c.title)} title={STR.panels.moveToThePlayhead2} onClick={() => set(c.id, { t: time })}>{formatTime(c.t)}</button>
          <input aria-label={STR.panels.chapterTitle} value={c.title} onChange={(e) => set(c.id, { title: e.target.value }, `chapter-${c.id}`)} />
          <button className="btn small" type="button" aria-label={STR.panels.deleteLabel(c.title)} onClick={() => edit((p) => ({ ...p, chapters: p.chapters.filter((x) => x.id !== c.id) }))}>✕</button>
        </div>
      ))}
      {list.length > 0 && (
        <>
          <pre className="chapter-text">{text}</pre>
          <button className="btn small" type="button" onClick={() => navigator.clipboard.writeText(text).then(() => onNotice(STR.panels.chaptersCopiedPasteThemInto), () => onNotice(STR.panels.copyingWasBlockedSelectThe))}>{STR.panels.copyForTheDescription}</button>
          {(text.split("\n").length < 3 || gaps.some((g) => g < 10)) && <p className="notice">{STR.panels.youtubeShowsChaptersOnlyWith}</p>}
        </>
      )}
    </>
  );
}

const TABS = [["media", STR.panels.media], ["text", STR.common.text], ["captions", STR.panels.captions], ["stickers", STR.panels.stickers], ["music", STR.panels.music], ["layout", STR.common.layout], ["chapters", STR.panels.chapters]];

/** Everything that can be added to the video. */
export default function Panels(props) {
  const { project, time, insert, edit } = props;
  const [tab, setTab] = useState("media");
  const tabs = TABS.filter(([id]) => id !== "chapters" || project.mode === "youtube");
  const current = tabs.some(([id]) => id === tab) ? tab : "media";
  return (
    <section className="panel-box" aria-label={STR.panels.addToTheVideo}>
      <div className="panel-tabs" role="tablist" aria-label={STR.panels.tools}>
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
            <div className="chips stickers">{STICKERS.map((s) => <button key={s} className="btn small" type="button" aria-label={STR.panels.addSticker(s)} onClick={() => insert(createItem("sticker", { start: time, duration: 3, text: s }))}>{s}</button>)}</div>
            <h3>{STR.panels.shapes}</h3>
            <div className="chips">{SHAPES.map(([shape, name]) => <button key={shape} className="btn small" type="button" onClick={() => insert(createItem("shape", { start: time, duration: 4, shape }))}>{name}</button>)}</div>
            <p className="hint">{STR.panels.forYourOwnLogoOr}</p>
          </>
        )}
        {current === "music" && <MusicPanel {...props} />}
        {current === "layout" && <LayoutPanel {...props} />}
        {current === "chapters" && <ChaptersPanel {...props} />}
        {current === "media" && (
          <div className="project-settings">
            <Check label={STR.panels.evenOutTheLoudnessOn} checked={project.normalize} onChange={(normalize) => edit((p) => ({ ...p, normalize }))} />
            <label className="field color-field">{STR.common.backgroundColor}<input type="color" value={project.background} onChange={(e) => edit((p) => ({ ...p, background: e.target.value }), "background")} /></label>
          </div>
        )}
      </div>
    </section>
  );
}
