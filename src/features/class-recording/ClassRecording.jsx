import { useEffect, useRef, useState } from "react";
import { downloadBlob, fileStamp, formatDuration } from "../../lib/utils.js";
import { createClassStudio } from "./classStudio.js";
import { CORNERS, FPS, HEIGHT, MOTION_FPS, PALETTES, RATIOS, SHAPES, SIZES, VIDEO_BITS, WIDTH, canShare, recordingType } from "./config.js";
import { clearBackup, findBackup, startBackup } from "./backup.js";
import { keepAwake } from "./keepAwake.js";
import { loadOverlay, nearestCorner, overlayBox, saveOverlay } from "./overlay.js";
import { createClassProject, inspect, withLength } from "./saveClass.js";
import { STR } from "./strings.js";
import css from "./ClassRecording.module.css";

const NAMES = { camera: STR.camera, mic: STR.mic };
const NO_DEVICES = { screen: "", camera: "", mic: "", hasScreenSound: false, isBasicNoise: false };

const RATIO_NAMES = Object.fromEntries(Object.keys(RATIOS).map((ratio) => [ratio, ratio]));
const SIZE_NAMES = Object.fromEntries(Object.keys(SIZES).map((size) => [size, STR[size]]));
const namesOf = (options) => Object.fromEntries(Object.entries(options).map(([id, { name }]) => [id, name]));
const SHAPE_NAMES = namesOf(SHAPES);
const PALETTE_NAMES = namesOf(PALETTES);
const FORMAT_NAMES = { webm: STR.webm, mp4: STR.mp4 };

function deviceProblem(kind, err) {
  if (["NotAllowedError", "SecurityError"].includes(err.name)) return STR.blocked(NAMES[kind]);
  if (["NotFoundError", "OverconstrainedError"].includes(err.name)) return STR.missing(NAMES[kind]);
  return STR.busy(NAMES[kind]);
}

function Choice({ label, options, value, onChange }) {
  return (
    <div className={css.choice} role="group" aria-label={label}>
      <span className={css.label}>{label}</span>
      {Object.entries(options).map(([id, text]) => (
        <button key={id} className={`btn small ${value === id ? "active" : ""}`} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>{text}</button>
      ))}
    </div>
  );
}

function Check({ label, checked, onChange }) {
  return <label className={css.check}><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />{label}</label>;
}

function CameraStyle({ overlay, hasCamera, onChange }) {
  const chooseShape = (shape) => onChange({ shape, radius: SHAPES[shape].radius, ratio: SHAPES[shape].ratio });
  return (
    <fieldset className={css.style}>
      <legend>{STR.style}</legend>
      {!hasCamera && <p className="hint">{STR.styleHint}</p>}
      <Choice label={STR.shape} options={SHAPE_NAMES} value={overlay.shape} onChange={chooseShape} />
      <label className={css.check}>
        <span className={css.label}>{STR.radius}</span>
        <input className={css.slider} type="range" min="0" max="50" value={overlay.radius} onChange={(e) => onChange({ shape: "custom", radius: Number(e.target.value) })} />
        {overlay.radius}%
      </label>
      <Choice label={STR.ratio} options={RATIO_NAMES} value={overlay.ratio} onChange={(ratio) => onChange({ ratio })} />
      <Choice label={STR.size} options={SIZE_NAMES} value={overlay.size} onChange={(size) => onChange({ size })} />
      <Check label={STR.border} checked={overlay.hasBorder} onChange={(hasBorder) => onChange({ hasBorder })} />
      {overlay.hasBorder && <Choice label={STR.palette} options={PALETTE_NAMES} value={overlay.palette} onChange={(palette) => onChange({ palette })} />}
    </fieldset>
  );
}

function MicLevel({ studio, isOn }) {
  const bar = useRef(null);
  useEffect(() => {
    if (!isOn) return;
    let id;
    const show = () => {
      if (bar.current) bar.current.style.transform = `scaleX(${studio.current?.level() || 0})`;
      id = requestAnimationFrame(show);
    };
    show();
    return () => cancelAnimationFrame(id);
  }, [isOn, studio]);
  return (
    <div className={css.level}>
      <span className={css.label}>{STR.level}</span>
      {isOn ? <span className={css.meter}><span ref={bar} /></span> : <span className="hint">{STR.micOff}</span>}
    </div>
  );
}

const PROBLEMS = { slow: STR.slow, camera: STR.cameraStuck, mic: STR.micSilent };

/** stage: setup | preview | preparing | recording | saving | failed | done */
export default function ClassRecording({ onClose }) {
  const [stage, setStage] = useState("setup");
  const [devices, setDevices] = useState(NO_DEVICES);
  const [overlay, setOverlay] = useState(loadOverlay);
  const [isClean, setIsClean] = useState(true);
  const [format, setFormat] = useState("webm");
  const [isMotion, setIsMotion] = useState(false);
  const [busy, setBusy] = useState(""); // screen | camera | mic | editor
  const [notice, setNotice] = useState("");
  const [isAsking, setIsAsking] = useState(false); // record without voice?
  const [backup, setBackup] = useState(null); // a class from last time
  const [hasNoAwake, setHasNoAwake] = useState(false);
  const [isMoving, setIsMoving] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [result, setResult] = useState(null); // { blob, url, name }
  const [isKept, setIsKept] = useState(false); // downloaded
  const studio = useRef(null);
  const holder = useRef(null);
  const alive = useRef(true);
  const startedAt = useRef(0);
  const drag = useRef(null);
  const [round, setRound] = useState(0); // a new studio for every class

  const isLive = ["setup", "preview", "preparing", "recording"].includes(stage);
  const problem = !canShare() ? STR.noShare : !recordingType("webm") ? STR.noRecorder : "";

  // ---- Studio ----
  useEffect(() => {
    if (problem) return;
    const current = createClassStudio({
      overlay,
      onChange: (patch) => setDevices((old) => ({ ...old, ...patch })),
      onLost: (kind) => setNotice(STR.stopped(NAMES[kind])),
      onProblem: (kind) => setNotice(PROBLEMS[kind]),
      onShareEnd: () => (current.stop(), setStage((now) => (["preview", "preparing"].includes(now) ? "setup" : now))),
    });
    studio.current = current;
    holder.current.replaceChildren(current.view);
    return () => current.close();
  }, [round]);
  useEffect(() => {
    alive.current = true;
    findBackup().then((found) => alive.current && setBackup(found));
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => () => result && URL.revokeObjectURL(result.url), [result]);

  useEffect(() => {
    if (stage !== "recording") return;
    const id = setInterval(() => setSeconds(Math.floor((Date.now() - startedAt.current) / 1000)), 250);
    setHasNoAwake(false);
    const letSleep = keepAwake(() => setHasNoAwake(true));
    return () => {
      clearInterval(id);
      letSleep();
    };
  }, [stage]);

  const isUnsaved = ["recording", "saving"].includes(stage) || Boolean(result && !isKept);
  useEffect(() => {
    if (!isUnsaved) return;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = ""; // for older browsers
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isUnsaved]);

  // ---- Devices ----
  async function share() {
    if (busy) return;
    setBusy("screen");
    setNotice("");
    try {
      await studio.current.share(isMotion);
    } catch (err) {
      if (!alive.current) return;
      if (err.name === "NotAllowedError" && !/system/i.test(err.message)) return onClose(); // the picker was cancelled
      setNotice(err.name === "NotAllowedError" ? STR.systemBlocked : STR.shareFailed(err.message));
    } finally {
      if (alive.current) setBusy("");
    }
  }

  async function toggle(kind, isOn, clean = isClean) {
    const { startCamera, stopCamera, startMic, stopMic } = studio.current;
    if (!isOn) return kind === "camera" ? stopCamera() : stopMic();
    setBusy(kind);
    setNotice("");
    let isDone = false;
    try {
      await (kind === "camera" ? startCamera() : startMic(clean));
      isDone = true;
    } catch (err) {
      if (alive.current) setNotice(deviceProblem(kind, err));
    } finally {
      if (alive.current) setBusy("");
    }
    return isDone;
  }

  function changeNoise(isOn) {
    setIsClean(isOn);
    if (devices.mic) toggle("mic", true, isOn); // opened again: browsers do not change this on an open mic
  }

  function changeMotion(isOn) {
    setIsMotion(isOn);
    studio.current.setMotion(isOn);
  }

  // ---- Camera position ----
  function place(patch) {
    const next = { ...overlay, ...patch };
    setOverlay(next);
    studio.current.setOverlay(next);
    saveOverlay(next);
  }
  const toCorner = (corner) => place({ corner, x: null, y: null });
  function changeFree(isFree) {
    place(isFree || overlay.x === null ? { isFree } : { isFree, corner: nearestCorner(overlayBox(overlay)), x: null, y: null });
  }

  function pointAt(e) {
    const box = holder.current.getBoundingClientRect();
    return { x: ((e.clientX - box.left) / box.width) * WIDTH, y: ((e.clientY - box.top) / box.height) * HEIGHT };
  }
  function startDrag(e) {
    const box = overlayBox(overlay);
    const { x, y } = pointAt(e);
    if (!devices.camera || x < box.x || y < box.y || x > box.x + box.w || y > box.y + box.h) return;
    e.preventDefault();
    holder.current.setPointerCapture(e.pointerId);
    drag.current = { dx: x - box.x, dy: y - box.y, next: null };
  }
  function moveDrag(e) {
    if (!drag.current) return;
    const { x, y } = pointAt(e);
    const box = overlayBox({ ...overlay, x: x - drag.current.dx, y: y - drag.current.dy });
    drag.current.next = { ...overlay, x: box.x, y: box.y };
    studio.current.setOverlay(drag.current.next);
  }
  function endDrag() {
    const next = drag.current?.next;
    drag.current = null;
    if (!next) return;
    const corner = nearestCorner(overlayBox(next));
    if (overlay.isFree) place({ corner, x: next.x, y: next.y });
    else toCorner(corner);
  }

  // ---- Recording ----
  /** A class without voice is usually a mistake, so it is asked first. */
  const askOrStart = () => (devices.mic ? start() : setIsAsking(true));
  async function turnOnMicAndStart() {
    if (await toggle("mic", true)) start();
  }

  async function start() {
    const current = studio.current;
    setNotice("");
    setIsMoving(false);
    setIsAsking(false);
    setStage("preparing");
    try {
      const { height, fps, isReduced } = await current.prepare(format);
      if (!alive.current || studio.current !== current) return;
      if (!current.isSharing()) return setStage("setup");
      const name = `class-recording-${fileStamp()}.${format}`;
      setBackup(null);
      current.record(format, startBackup(name), ({ blob, error }) => finish(blob, error, name));
      if (isReduced) setNotice(STR.reduced(height, fps));
      startedAt.current = Date.now();
      setSeconds(0);
      setStage("recording");
    } catch (err) {
      if (!alive.current) return;
      setNotice(STR.failed(err.message));
      setStage("failed");
    }
  }

  async function finish(blob, error, name) {
    if (!alive.current) return;
    if (!blob.size) {
      setNotice(STR.failed(error?.message || STR.empty));
      return setStage("failed");
    }
    setStage("saving");
    studio.current?.close(); // camera, mic and screen are free again
    setDevices(NO_DEVICES);
    const file = await withLength(blob);
    const { hasSound } = await inspect(file);
    if (!alive.current) return;
    setNotice([error && STR.partly, !hasSound && STR.noSound].filter(Boolean).join(" "));
    setIsKept(false);
    setResult({ blob: file, url: URL.createObjectURL(file), name, hasSound });
    setStage("done");
  }
  function restore() {
    finish(backup.blob, null, backup.name);
    setBackup(null);
  }
  function removeBackup() {
    clearBackup();
    setBackup(null);
  }
  /** The class is safe somewhere else, or not wanted. */
  function markKept() {
    setIsKept(true);
    clearBackup();
  }

  const stop = () => studio.current.stop();
  /** While recording this also saves the class. */
  function stopSharing() {
    studio.current.stop();
    studio.current.stopShare();
    if (stage === "preview") setStage("setup");
  }

  function retry() {
    setNotice("");
    if (devices.screen) return start();
    setStage("setup");
    share();
  }

  // ---- Afterwards ----
  function download() {
    downloadBlob(result.blob, result.name);
    markKept();
  }
  async function openEditor() {
    setBusy("editor");
    setNotice("");
    try {
      const address = await createClassProject(result.blob, result.name);
      markKept(); // the editor has its own copy
      setTimeout(() => window.location.assign(address)); // after the leave warning is gone
    } catch (err) {
      setNotice(STR.editorFailed(err.message));
      setBusy("");
    }
  }
  function mayLeave() {
    if (!result || isKept) return true;
    if (!window.confirm(STR.leave)) return false;
    clearBackup();
    return true;
  }
  function again() {
    if (!mayLeave()) return;
    setResult(null);
    setNotice("");
    setStage("setup");
    setRound((n) => n + 1);
  }

  // ---- Page ----
  const placeName = overlay.x === null ? CORNERS[overlay.corner] : STR.free;
  const deviceButton = (kind) => (
    <button className={`btn ${devices[kind] ? "active" : ""}`} type="button" aria-pressed={Boolean(devices[kind])} disabled={busy === kind} onClick={() => toggle(kind, !devices[kind])}>
      {(devices[kind] ? STR.turnOff : STR.turnOn)(NAMES[kind].toLowerCase())}
    </button>
  );
  const positions = (
    <>
      <Choice label={STR.position} options={CORNERS} value={overlay.x === null ? overlay.corner : ""} onChange={toCorner} />
      <Check label={STR.free} checked={overlay.isFree} onChange={changeFree} />
    </>
  );
  const codec = format === "mp4" ? "H.264" : /vp\d/.exec(recordingType(format))?.[0].toUpperCase() || "WebM";

  return (
    <main className={css.content}>
      <header className={css.header}>
        <button className="btn small" type="button" disabled={["preparing", "recording", "saving"].includes(stage)} onClick={() => mayLeave() && onClose()}>{STR.back}</button>
        <h1>{STR.title}</h1>
        {stage === "recording" && (
          <>
            <span className={css.badge} role="status">{STR.recording}</span>
            <span className={css.timer} role="timer">{formatDuration(seconds)}</span>
            <span className="hint">{devices.camera ? STR.cameraAt(placeName) : STR.cameraOff}</span>
          </>
        )}
      </header>

      {problem && <p className="notice" role="alert">{problem}</p>}
      {notice && <p className="notice" role="alert">{notice}</p>}

      {backup && ["setup", "preview"].includes(stage) && (
        <div className={css.ask} role="alert">
          <p>{STR.found}</p>
          <button className="btn" type="button" onClick={restore}>{STR.restore}</button>
          <button className="btn" type="button" onClick={removeBackup}>{STR.remove}</button>
        </div>
      )}
      {stage === "setup" && !devices.screen && (
        <section className={css.start}>
          <p>{STR.intro}</p>
          <button className="btn primary" type="button" disabled={Boolean(problem || busy)} onClick={share}>{busy === "screen" ? STR.sharing : STR.share}</button>
        </section>
      )}
      {stage === "preview" && <p className="hint">{STR.previewNote}</p>}

      <div
        ref={holder}
        className={`${css.picture} ${stage === "preview" ? css.big : ""}`}
        role="img"
        aria-label={STR.picture}
        hidden={!isLive || !devices.screen}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      />

      {stage === "preparing" && <p role="status">{STR.preparing}</p>}
      {["setup", "preview"].includes(stage) && devices.screen && (
        <>
          {isAsking && !devices.mic ? (
            <div className={css.ask} role="alert">
              <p>{STR.micWarning}</p>
              <button className="btn primary" type="button" disabled={Boolean(busy)} onClick={turnOnMicAndStart}>{STR.micAndStart}</button>
              <button className="btn" type="button" disabled={Boolean(busy)} onClick={start}>{STR.noVoice}</button>
              <button className="btn" type="button" onClick={() => setIsAsking(false)}>{STR.cancel}</button>
            </div>
          ) : (
            !devices.mic && <p className="hint">{STR.micWarning}</p>
          )}
          <p className="hint">{devices.hasScreenSound ? STR.screenSound : STR.noScreenSound}</p>
          {!studio.current?.canHide && <p className="hint">{STR.stayHere}</p>}
          <div className={css.row}>
            {stage === "setup" ? <button className="btn" type="button" onClick={() => setStage("preview")}>{STR.preview}</button> : <button className="btn" type="button" onClick={() => setStage("setup")}>{STR.edit}</button>}
            <button className="btn primary" type="button" disabled={Boolean(busy)} onClick={askOrStart}>{STR.start}</button>
            {stage === "setup" && <button className="btn" type="button" onClick={stopSharing}>{STR.stopSharing}</button>}
          </div>
          <section className={css.panel}>
            <div className={css.row}>{deviceButton("camera")}{deviceButton("mic")}</div>
            <MicLevel studio={studio} isOn={Boolean(devices.mic)} />
            {positions}
            {devices.camera && <p className="hint">{STR.freeHint}</p>}
            <CameraStyle overlay={overlay} hasCamera={Boolean(devices.camera)} onChange={place} />
            <Check label={STR.noise} checked={isClean} onChange={changeNoise} />
            {devices.isBasicNoise && <p className="hint">{STR.noiseBasic}</p>}
            {stage === "setup" && <Check label={STR.motion} checked={isMotion} onChange={changeMotion} />}
            {recordingType("mp4") && <><Choice label={STR.format} options={FORMAT_NAMES} value={format} onChange={setFormat} /><p className="hint">{STR.formatHint}</p></>}
            {stage === "preview" && (
              <p className="hint">
                {STR.quality}: {[STR.screenQuality(devices.screen), devices.camera && STR.cameraQuality(devices.camera), STR.videoQuality(`${WIDTH}x${HEIGHT}, ${isMotion ? MOTION_FPS : FPS} fps, ${codec}, ${VIDEO_BITS / 1e6} Mbps`)].filter(Boolean).join(" | ")}
              </p>
            )}
          </section>
        </>
      )}

      {stage === "recording" && (
        <>
          <div className={css.row}>
            <button className="btn danger" type="button" onClick={stop}>{STR.stop}</button>
            <button className={`btn ${isMoving ? "active" : ""}`} type="button" aria-expanded={isMoving} onClick={() => setIsMoving((on) => !on)}>{STR.move}</button>
            <button className="btn" type="button" onClick={stopSharing}>{STR.stopSharing}</button>
            {deviceButton("camera")}
            {deviceButton("mic")}
          </div>
          <MicLevel studio={studio} isOn={Boolean(devices.mic)} />
          {hasNoAwake && <p className="hint">{STR.noAwake}</p>}
          {!studio.current?.canHide && <p className="hint">{STR.stayHere}</p>}
          {isMoving && <section className={css.panel}>{positions}</section>}
        </>
      )}

      {stage === "saving" && <p role="status">{STR.saving}</p>}
      {stage === "failed" && <button className="btn primary" type="button" disabled={Boolean(busy)} onClick={retry}>{STR.retry}</button>}
      {stage === "done" && (
        <section className={css.start}>
          <h2>{STR.done}</h2>
          <video className={css.result} src={result.url} controls playsInline />
          <p className="hint">{result.name}. {STR.onlyHere}</p>
          <div className={css.row}>
            <button className="btn primary" type="button" onClick={download}>{STR.download}</button>
            <button className="btn" type="button" disabled={busy === "editor"} onClick={openEditor}>{busy === "editor" ? STR.opening : STR.editor}</button>
            <button className="btn" type="button" onClick={again}>{result.hasSound ? STR.again : STR.retry}</button>
          </div>
        </section>
      )}
    </main>
  );
}
