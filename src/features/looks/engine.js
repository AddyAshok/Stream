import { isHandheld } from "../../lib/device.js";
import { canChangeVideo, isCapable, startVideoEffect } from "../../lib/videoEffect.js";
import { lookOf } from "./list.js";
import { createLookRenderer } from "./renderer.js";

const MIN_RATE = 20; // pictures per second
const SLOW_SECONDS = 3;
const SMOOTH_RATE = 24; // the screen of a page that is not overloaded is faster
const HIDDEN_MS = 66; // between pictures while the tab is hidden

let hasGraphics = null;
function canDraw() {
  if (hasGraphics === null) {
    const gl = document.createElement("canvas").getContext("webgl2");
    hasGraphics = Boolean(gl);
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  }
  return hasGraphics;
}
/** Also iPhone, Safari and Firefox, in another way; see startOnPage. */
export const canUseLooks = () => canDraw() && (canChangeVideo() || "captureStream" in HTMLCanvasElement.prototype);

/** "high": with face and person finder. "medium": everything, those looks as "Basic". "low": only the light ones. */
export function lookTier() {
  const memory = navigator.deviceMemory ?? 8; // not told by every browser
  if ((navigator.hardwareConcurrency || 4) < 4 || memory < 4) return "low";
  return canChangeVideo() && isCapable({ phones: memory >= 8 }) ? "high" : "medium";
}
export const isLookPossible = (look) => look.low || lookTier() !== "low";
export const isBasic = (look) => Boolean(look.area) && lookTier() !== "high";

/** Looks on my video. set({ looks: [{ id, level }], tints }). */
export function startLooks(handlers) {
  const effect = canChangeVideo() ? startInWorker(handlers) : startOnPage(handlers);
  return {
    ...effect,
    set: ({ looks, tints }) => effect.set({ tints, looks: looks.map(({ id, level }) => ({ id, level, pack: lookOf(id).pack, isBasic: isBasic(lookOf(id)) })) }),
  };
}

function startInWorker(handlers) {
  const worker = new Worker(new URL("./looks.worker.js", import.meta.url), { type: "module" });
  const effect = startVideoEffect({ worker, ...handlers });
  worker.postMessage({ load: document.baseURI, isSquare: isHandheld() });
  return { ...effect, set: (settings) => worker.postMessage(settings) };
}

/** For browsers that cannot do it in a worker: drawn on a canvas of the page, without a finder. */
function startOnPage({ onPainted, onStop }) {
  const renderer = createLookRenderer(() => document.createElement("canvas"));
  const { canvas } = renderer;
  const track = canvas.captureStream(30).getVideoTracks()[0];
  const video = Object.assign(document.createElement("video"), { muted: true, playsInline: true });
  let settings = null;
  let hasPainted = false;
  let isClosed = false;
  let asked = 0;
  let since = 0;
  let drawn = 0;
  let ticks = 0;
  let ticking = 0;
  let busy = 0;
  let slow = 0;

  function stop(reason, details) {
    if (!isClosed) onStop(reason, details);
  }
  function paint() {
    if (isClosed || !settings || !video.videoWidth || !video.srcObject) return;
    try {
      const active = settings.looks.filter((l) => l.level > 0);
      renderer.draw(video, video.videoWidth, video.videoHeight, active.length ? active : settings.looks.slice(0, 1), { time: performance.now() / 1000, tints: settings.tints });
    } catch (err) {
      return stop("failed", err.message);
    }
    if (hasPainted) return;
    hasPainted = true;
    onPainted();
  }
  /** A slow camera alone is no reason to stop: this page must also be busy, or its screen slow. */
  function watch() {
    const now = performance.now();
    drawn += 1;
    if (!since || now - since > 3000) [since, drawn, ticks, busy] = [now, 0, 0, 0]; // just started, or was hidden
    if (now - since < 1000) return;
    const seconds = (now - since) / 1000;
    const isSlow = drawn / seconds < MIN_RATE && (busy / 1000 / seconds > 0.6 || ticks / seconds < SMOOTH_RATE);
    slow = isSlow ? slow + 1 : 0;
    if (slow >= SLOW_SECONDS) stop("slow", `${Math.round(drawn / seconds)} pictures per second`);
    [since, drawn, ticks, busy] = [now, 0, 0, 0];
  }
  function tick() {
    ticks += 1;
    ticking = requestAnimationFrame(tick);
  }
  function next() {
    if (isClosed) return;
    if (video.requestVideoFrameCallback)
      asked = video.requestVideoFrameCallback(() => {
        const startedAt = performance.now();
        paint();
        busy += performance.now() - startedAt;
        watch();
        next();
      });
    else
      asked = requestAnimationFrame(() => {
        paint();
        next();
      });
  }
  // A hidden tab gets no such calls. A timer in a worker is not slowed down.
  const url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${HIDDEN_MS})`]));
  const timer = new Worker(url);
  URL.revokeObjectURL(url);
  timer.onmessage = () => document.hidden && paint();
  next();
  tick();
  return {
    track,
    set(value) {
      settings = value;
      if (video.paused && video.srcObject) video.play().catch(() => {});
    },
    setSource(source) {
      renderer.forget();
      since = 0;
      video.srcObject = source ? new MediaStream([source]) : null;
      if (source) video.play().catch(() => {});
    },
    close() {
      isClosed = true;
      timer.terminate();
      cancelAnimationFrame(ticking);
      if (video.cancelVideoFrameCallback) video.cancelVideoFrameCallback(asked);
      else cancelAnimationFrame(asked);
      video.srcObject = null;
      track.stop();
      renderer.close();
    },
  };
}
