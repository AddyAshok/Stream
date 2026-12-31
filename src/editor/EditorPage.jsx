import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./editor.css";
import { FileButton } from "./ui/fields.jsx";
import Dialog from "./ui/Dialog.jsx";
import ExportDialog from "./ui/ExportDialog.jsx";
import Inspector from "./ui/Inspector.jsx";
import Panels from "./ui/Panels.jsx";
import Preview from "./ui/Preview.jsx";
import ThumbnailDialog from "./ui/ThumbnailDialog.jsx";
import Timeline from "./ui/Timeline.jsx";
import { recogniseSpeech, toCaptions } from "./engine/captions.js";
import { loadProject } from "./engine/db.js";
import { addItem, addItemTo, addVideo, createItem, duplicateItem, itemById, itemsOn, patchItem, projectLength, removeItem, reorderItem, rippleDelete, splitItem } from "./engine/model.js";
import { makeMusic } from "./engine/music.js";
import { createPlayer, soundOnly } from "./engine/player.js";
import { FORMATS, MODES } from "./engine/presets.js";
import { itemEnd, sourceLength } from "./engine/time.js";
import { createWorkerClient } from "./engine/workerClient.js";
import { dropOldRecordings, roomRecordings } from "./recordings.js";
import { ExportReactions, PreviewReactions, RightTabs, TimelineReactions, useReactions, useReactionSounds } from "../features/editor-reactions/index.jsx";
import { useMedia } from "./useMedia.js";
import { useProject } from "./useProject.js";
import { STR } from "../strings.js";

const MAX_MASK_SECONDS = 300;
const SHORTCUTS = [
  [STR.editorPage.spaceOrK, STR.editorPage.playOrPause], [STR.editorPage.leftRight, STR.editorPage.oneFrameBackOrForward], ["S", STR.editorPage.splitTheSelectedClipAt],
  ["Delete", STR.editorPage.deleteTheClip], [STR.editorPage.shiftDelete, STR.editorPage.deleteTheClipAndClose], [STR.editorPage.ctrlCmdD, STR.editorPage.duplicate], [STR.editorPage.ctrlCmdZ, STR.editorPage.undo],
  [STR.editorPage.ctrlCmdShiftZ, STR.editorPage.redo], ["+ / -", STR.editorPage.zoomTheTimeline], [STR.editorPage.homeEnd, STR.editorPage.goToTheStartOr],
];

function Editor({ initial }) {
  const [notice, setNotice] = useState("");
  const showError = useCallback((text) => setNotice(text), []);
  const reactions = useReactions({ initial }); // own list, own undo; the clips never see it
  const { project, edit, undo, redo, save, saveState, canUndo, canRedo } = useProject(initial, showError, reactions.saved);
  const [selectedId, setSelectedId] = useState("");
  const [time, setTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [scale, setScale] = useState(20); // pixels per second
  const [snap, setSnap] = useState(true);
  const [dialog, setDialog] = useState("");
  const [task, setTask] = useState(null); // a long job that can be stopped: { label, progress, abort }

  useReactionSounds({ list: reactions.list, time, isPlaying, isOn: reactions.hasPreviewSound });
  const { close: closeReactions, open: openReactions } = reactions;
  useEffect(() => {
    if (selectedId) closeReactions(); // a clip was selected: show its settings, as always
  }, [selectedId, closeReactions]);
  /** id: a reaction, or null to keep the one just added. */
  const showReactions = (id = "") => {
    setSelectedId("");
    if (id !== null) openReactions(id);
  };

  // One worker for live sound, one for slow work, so playing never waits.
  const clients = useMemo(() => [createWorkerClient(), createWorkerClient()], []);
  const player = useMemo(() => createPlayer({ client: clients[0], onTime: setTime, onPlaying: setIsPlaying, onError: showError }), [clients, showError]);
  const library = useMedia({ projectId: initial.id, clients, onError: showError });
  const { media } = library;
  const justAdded = useRef(""); // id of the clip to show after it is on the timeline
  const selected = itemById(project, selectedId);
  useEffect(() => () => {
    player.close();
    clients.forEach((c) => c.close());
  }, [clients, player]);
  useEffect(() => {
    player.update(project, media);
    // Something was just added: make sure it can be seen, and a new title can be typed over at once.
    const added = itemById(project, justAdded.current);
    if (!added) return;
    justAdded.current = "";
    if (player.time < added.start || player.time >= itemEnd(added)) player.seek(added.start);
    if (added.type === "text" && !added.isCaption) document.querySelector(".inspector-box textarea")?.select();
  }, [player, project, media]);
  useEffect(() => player.select(selectedId), [player, selectedId]);

  const insertAll = useCallback((items, place = addItem) => {
    edit((p) => items.reduce((next, item) => place(next, item), p));
    justAdded.current = items.at(-1).id;
    setSelectedId(items.at(-1).id);
  }, [edit]);
  const insert = useCallback((item) => insertAll([item]), [insertAll]);
  const itemFor = (m, start) => createItem(m.kind, { mediaId: m.id, start, duration: m.kind === "image" ? 4 : m.duration, ...(m.kind === "image" ? { w: 0.4, h: 0.4, fit: "contain" } : {}) });
  const addToTimeline = (m) => insertAll([itemFor(m, player.time)], m.kind === "video" ? addVideo : addItem);
  /** Pictures and videos over the main video, small at first. */
  const addOverlay = (m) => insertAll([{ ...itemFor(m, player.time), w: 0.4, h: 0.4, fit: "contain" }], (p, item) => addItemTo(p, item, "overlay"));
  /** Reads files one after another, so they keep their order on the timeline. */
  async function importFiles(files, wanted, place = addToTimeline) {
    for (const file of files) {
      const m = await library.add(file);
      if (!m || m.kind === "lut") continue;
      if (wanted && !wanted.includes(m.kind)) showError(STR.editorPage.isItIsInThe(m.name, m.kind === "image" ? STR.editorPage.anImage : m.kind === "audio" ? STR.editorPage.aSound : STR.editorPage.aVideo));
      else place(m);
    }
  }

  // First opening after a call: bring in its recordings, the one made for this mode on the timeline.
  const hasLoaded = useRef(false);
  useEffect(() => {
    if (hasLoaded.current) return;
    hasLoaded.current = true;
    (async () => {
      try {
        await library.load();
        if (!initial.fromRoom) return;
        const wanted = initial.mode === "youtube" ? "16:9" : "9:16";
        const records = (await roomRecordings(initial.fromRoom)).sort((a, b) => a.addedAt - b.addedAt);
        const main = records.some((r) => r.format === wanted) ? wanted : records[0]?.format;
        let ok = true;
        let at = 0;
        for (const record of records) {
          const added = await library.add(record.blob, { name: record.name, kind: "video", format: record.format, isRecording: true });
          if (!added) {
            ok = false;
            continue;
          }
          if (record.format !== main) continue;
          const start = at;
          edit((p) => addItem(p, itemFor(added, start)));
          at += added.duration;
        }
        if (at) setScale(Math.min(60, Math.max(0.5, (window.innerWidth - 220) / at)));
        if (ok) edit((p) => ({ ...p, fromRoom: "" }));
        await dropOldRecordings();
      } catch (err) {
        showError(STR.editorPage.theProjectCouldNotBe(err.message));
      }
    })();
  }, []);

  /** Runs a slow job with a progress bar and a Stop button. */
  async function runTask(label, action) {
    const stop = new AbortController();
    const show = (progress, text = label) => setTask({ label: text, progress, stop });
    show(0);
    try {
      await action({ onProgress: show, signal: stop.signal });
    } catch (err) {
      if (err.message !== "cancelled") showError(`${label}: ${err.message}`);
    } finally {
      setTask(null);
    }
  }

  const makeCaptions = ({ style, perCaption, model, language }) => runTask(STR.editorPage.makingCaptions, async (options) => {
    const words = await recogniseSpeech({ client: clients[1], project: soundOnly(project), model, language, ...options });
    if (!words.length) throw new Error(STR.editorPage.noSpeechWasFoundIn);
    const items = toCaptions(words, style, perCaption);
    edit((p) => items.reduce(addItem, { ...p, items: p.items.filter((i) => !i.isCaption) }));
    setNotice(STR.editorPage.captionsAddedPleaseCheckThe(items.length));
  });

  const partOf = (item) => {
    const length = sourceLength(item);
    return { blob: media.find((m) => m.id === item.mediaId).blob, from: Math.max(0, item.in - 0.5), to: item.in + length + 0.5 };
  };
  const trackFace = (item) => runTask(STR.editorPage.findingTheFace, async (options) => {
    const { trackFace: find } = await import("./engine/vision.js");
    const faceTrack = await find({ ...partOf(item), ...options });
    edit((p) => patchItem(p, item.id, { faceTrack, fit: "cover" }));
  });
  const cutOut = (item) => {
    if (sourceLength(item) > MAX_MASK_SECONDS) return setNotice(STR.editorPage.splitThisClipFirstThis);
    return runTask(STR.editorPage.findingThePerson, async (options) => {
      const { cutOutPerson } = await import("./engine/vision.js");
      const mask = await cutOutPerson({ ...partOf(item), ...options });
      const record = await library.add(null, { name: STR.editorPage.personOutline, kind: "mask", mask });
      if (record) edit((p) => patchItem(p, item.id, { backdrop: { ...itemById(p, item.id).backdrop, mode: "blur", maskId: record.id } }));
    });
  };
  const addMusic = (track) => runTask(STR.editorPage.making(track.name), async () => {
    const existing = media.find((m) => m.name === `${track.name}.wav`);
    const m = existing || (await library.add(await makeMusic(track), { name: `${track.name}.wav`, kind: "audio" }));
    if (!m) return;
    const start = time >= projectLength(project) - 1 ? 0 : time;
    insert(createItem("audio", { mediaId: m.id, start, duration: Math.max(5, projectLength(project) - start), isMusic: true, duck: 60, volume: 0.35, fadeIn: 0.5, fadeOut: 2, loop: true }));
  });

  // ---- Actions on the selected clip ----
  const actions = {
    split: () => {
      const under = selected && time > selected.start && time < itemEnd(selected) ? selected : itemsOn(project, project.tracks.find((t) => t.kind === "video")?.id).find((i) => time > i.start && time < itemEnd(i));
      if (under) edit((p) => splitItem(p, under.id, time));
      else setNotice(STR.editorPage.moveThePlayheadOverA);
    },
    remove: () => selected && edit((p) => removeItem(p, selected.id)),
    ripple: () => selected && edit((p) => rippleDelete(p, selected.id)),
    duplicate: () => {
      if (!selected) return;
      const [next, id] = duplicateItem(project, selected.id);
      edit(() => next);
      setSelectedId(id);
    },
    earlier: () => selected && edit((p) => reorderItem(p, selected.id, -1)),
    later: () => selected && edit((p) => reorderItem(p, selected.id, 1)),
  };
  const zoom = (by) => setScale((s) => Math.min(400, Math.max(0.2, s * by)));
  const fps = project.fps[project.mode];

  const handleKey = useRef(null);
  handleKey.current = (e) => {
    const { target, key } = e;
    if (dialog || target.closest("dialog") || target.isContentEditable || /^(TEXTAREA|SELECT)$/.test(target.tagName)) return;
    if (target.tagName === "INPUT" && !["checkbox", "range", "color"].includes(target.type)) return;
    const isRange = target.type === "range";
    const command = e.ctrlKey || e.metaKey;
    const low = key.toLowerCase();
    const run = (action) => {
      e.preventDefault();
      action();
    };
    if (command) {
      if (low === "z") run(e.shiftKey ? redo : undo);
      else if (low === "y") run(redo);
      else if (low === "d") run(actions.duplicate);
      else if (low === "s") run(save);
      return;
    }
    if (e.altKey) return;
    // Space on a focused button or checkbox keeps its normal meaning.
    if (low === "k" || (key === " " && !/^(BUTTON|INPUT|SUMMARY)$/.test(target.tagName))) run(player.toggle);
    else if (low === "s") run(actions.split);
    else if (key === "Delete" || key === "Backspace") run(e.shiftKey ? actions.ripple : actions.remove);
    else if (key === "+" || key === "=") run(() => zoom(1.3));
    else if (key === "-") run(() => zoom(1 / 1.3));
    else if (isRange) return;
    else if (key === "ArrowLeft" || key === "ArrowRight") run(() => player.seek(player.time + (key === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 1 : 1 / fps)));
    else if (key === "Home") run(() => player.seek(0));
    else if (key === "End") run(() => player.seek(projectLength(project)));
  };
  useEffect(() => {
    const listen = (e) => handleKey.current(e);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  const jobs = [...library.busy, ...(task ? [{ id: "task", ...task }] : [])];
  const formats = Object.entries(FORMATS).filter(([, f]) => f.mode === project.mode);
  const setFormat = (id) => edit((p) => ({ ...p, formats: { ...p.formats, [p.mode]: id }, fps: { ...p.fps, [p.mode]: FORMATS[id].fpsOptions.includes(p.fps[p.mode]) ? p.fps[p.mode] : 30 } }));
  const open = (name) => {
    player.pause();
    setDialog(name);
  };
  const format = FORMATS[project.formats[project.mode]];

  return (
    <div className="editor">
      <header className="editor-top">
        <a className="btn small" href="?edit=list" onClick={async (e) => { e.preventDefault(); await save(); window.location.assign("?edit=list"); }}>{STR.editorPage.projects}</a>
        <input className="project-name" aria-label={STR.editorPage.projectName} value={project.name} onChange={(e) => edit((p) => ({ ...p, name: e.target.value }), "name")} />
        <div className="mode-switch" role="group" aria-label={STR.editorPage.editFor}>
          {Object.entries(MODES).map(([id, name]) => <button key={id} type="button" aria-pressed={project.mode === id} onClick={() => edit((p) => ({ ...p, mode: id }))}>{name}</button>)}
        </div>
        <select aria-label={STR.editorPage.format} value={project.formats[project.mode]} onChange={(e) => setFormat(e.target.value)}>{formats.map(([id, f]) => <option key={id} value={id}>{f.name}</option>)}</select>
        {format.fpsOptions.length > 1 && <select aria-label={STR.editorPage.framesPerSecond} value={fps} onChange={(e) => edit((p) => ({ ...p, fps: { ...p.fps, [p.mode]: Number(e.target.value) } }))}>{format.fpsOptions.map((f) => <option key={f} value={f}>{f} {STR.editorPage.fps}</option>)}</select>}
        {format.canUse4K && <select aria-label={STR.editorPage.resolution} value={project.use4K ? "4k" : "1080"} onChange={(e) => edit((p) => ({ ...p, use4K: e.target.value === "4k" }))}><option value="1080">1080p</option><option value="4k">4K</option></select>}
        <span className="save-state" role="status">{{ saved: STR.editorPage.saved, saving: STR.editorPage.saving, unsaved: STR.editorPage.notSavedYet, failed: STR.editorPage.notSaved }[saveState]}</span>
        <span className="top-end">
          <button className="btn small" type="button" onClick={() => open("keys")}>{STR.editorPage.shortcuts}</button>
          <button className="btn small" type="button" disabled={!project.items.length} onClick={() => open("thumbnail")}>{project.mode === "youtube" ? STR.common.thumbnail : STR.common.coverImage}</button>
          <button className="btn small primary" type="button" disabled={!project.items.length || jobs.length > 0} onClick={() => open("export")}>{STR.common.exportLabel}</button>
        </span>
      </header>
      {notice && <p className="banner notice-bar" role="alert"><span>{notice}</span> <button className="btn small" type="button" onClick={() => setNotice("")}>{STR.common.ok}</button></p>}
      {jobs.map((job) => (
        <div key={job.id} className="job" role="status">
          <span>{job.label}</span> <progress max="1" value={job.progress} aria-label={job.label} />
          {job.stop && <button className="btn small" type="button" onClick={() => job.stop.abort()}>{STR.common.stop}</button>}
        </div>
      ))}
      <div className="editor-main">
        <Panels project={project} time={time} edit={edit} insert={insert} insertAll={insertAll} library={library} addToTimeline={addToTimeline} onImport={importFiles} onDelete={(m) => library.remove(m).catch((err) => showError(err.message))} onCaptions={makeCaptions} onMusic={addMusic} isBusy={jobs.length > 0} onError={showError} onNotice={setNotice} />
        <Preview player={player} project={project} time={time} isPlaying={isPlaying} selected={selected} onSelect={setSelectedId} edit={edit} overlay={<PreviewReactions reactions={reactions} time={time} />} />
        <section className="panel-box inspector-box" aria-label={STR.editorPage.clipSettings}>
          <RightTabs reactions={reactions} onOpen={() => showReactions()} project={project} player={player} length={projectLength(project)} fps={fps} clipSettings={<Inspector item={selected} project={project} time={time} edit={edit} media={media} onLut={(file) => library.add(file)} onCutOut={cutOut} onTrackFace={trackFace} />} />
        </section>
      </div>
      <div className="timeline-tools" role="group" aria-label={STR.editorPage.timelineTools}>
        <FileButton label="+ Video" accept="video/*,.mkv" multiple className="primary" onFiles={(files) => importFiles(files, ["video"])} />
        <FileButton label="+ Overlay" accept="image/*,video/*,.mkv" multiple className="primary" onFiles={(files) => importFiles(files, ["image", "video"], addOverlay)} />
        <button className="btn small primary" type="button" onClick={() => insert(createItem("text", { start: player.time, duration: 4 }))}>{STR.editorPage.text}</button>
        <FileButton label="+ Audio" accept="audio/*,.m4a" multiple className="primary" onFiles={(files) => importFiles(files, ["audio"])} />
        <button className="btn small" type="button" disabled={!canUndo} onClick={undo}>{STR.editorPage.undo}</button>
        <button className="btn small" type="button" disabled={!canRedo} onClick={redo}>{STR.editorPage.redo}</button>
        <button className="btn small" type="button" onClick={actions.split}>{STR.editorPage.split}</button>
        <button className="btn small" type="button" disabled={!selected} onClick={actions.duplicate}>{STR.editorPage.duplicate}</button>
        <button className="btn small" type="button" disabled={!selected} onClick={actions.earlier} aria-label={STR.editorPage.swapWithTheClipBefore}>{STR.editorPage.move}</button>
        <button className="btn small" type="button" disabled={!selected} onClick={actions.later} aria-label={STR.editorPage.swapWithTheClipAfter}>{STR.editorPage.move2}</button>
        <button className="btn small" type="button" disabled={!selected} onClick={actions.remove}>{STR.common.deleteLabel}</button>
        <button className="btn small" type="button" disabled={!selected} onClick={actions.ripple}>{STR.editorPage.deleteAndCloseGap}</button>
        <label className="check"><input type="checkbox" checked={snap} onChange={(e) => setSnap(e.target.checked)} />{STR.editorPage.snap}</label>
        <span className="top-end">
          <button className="btn small" type="button" aria-label={STR.editorPage.zoomOut} onClick={() => zoom(1 / 1.3)}>-</button>
          <button className="btn small" type="button" onClick={() => setScale(Math.min(200, Math.max(0.2, (window.innerWidth - 220) / Math.max(1, projectLength(project)))))}>{STR.editorPage.fit}</button>
          <button className="btn small" type="button" aria-label={STR.editorPage.zoomIn} onClick={() => zoom(1.3)}>+</button>
        </span>
      </div>
      <Timeline project={project} media={media} time={time} scale={scale} snap={snap} selectedId={selectedId} onSelect={setSelectedId} onSeek={player.seek} edit={edit} extraTrack={(width) => <TimelineReactions reactions={reactions} width={width} scale={scale} time={time} length={projectLength(project)} fps={fps} onSelect={showReactions} />} />
      {dialog === "export" && <ExportDialog project={project} client={clients[1]} onClose={() => setDialog("")} extraOptions={<ExportReactions reactions={reactions} />} extraArgs={reactions.exportArgs} />}
      {dialog === "thumbnail" && <ThumbnailDialog project={project} player={player} startTime={Math.min(time, Math.max(0, projectLength(project) - 0.1))} onClose={() => setDialog("")} onError={showError} />}
      {dialog === "keys" && <Dialog title={STR.editorPage.keyboardShortcuts} onClose={() => setDialog("")}><dl className="shortcuts">{SHORTCUTS.map(([k, what]) => <div key={k}><dt>{k}</dt><dd>{what}</dd></div>)}</dl></Dialog>}
    </div>
  );
}

/** Opens a saved project by its id. */
export default function EditorPage({ projectId }) {
  const [state, setState] = useState({});
  useEffect(() => {
    loadProject(projectId).then(
      (project) => setState(project ? { project } : { error: STR.editorPage.thisProjectWasNotFound }),
      (err) => setState({ error: STR.editorPage.theProjectCouldNotBe2(err.message) }),
    );
  }, [projectId]);
  if (state.project) return <Editor initial={state.project} />;
  return (
    <main className="setup"><div className="setup-card" role="status"><p>{state.error || STR.editorPage.openingTheProject}</p>{state.error && <a className="btn" href="?edit=list">{STR.editorPage.seeAllProjects}</a>}</div></main>
  );
}
