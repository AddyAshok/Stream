import { isHandheld } from "../../lib/device.js";
import { relieve } from "../../lib/relief.js";

/**
 * One loop draws every moving filter on this page, at most 30 times a second, and watches the speed.
 * A slow device first gets a smaller working size; below 20 pictures a second for more than 3 seconds
 * the filters pause here. The call itself is never touched.
 */
const STEP_MS = 1000 / 30;
const GOOD_FPS = 24;
const MIN_FPS = 20;
const SLOW_SECONDS = 3;
const SIZES = [960, 640, 448, 320];

const drawers = new Set();
const listeners = new Set();
let size = isHandheld() ? 1 : 0;
let isPaused = false;
let frameId = 0;
let lastDraw = 0;
let count = 0;
let since = 0;
let slow = 0;

const tell = () => listeners.forEach((listener) => listener());
/** Longest side of the picture while a filter works on it. */
export const workingSize = () => SIZES[size];

function restart(now) {
  count = 0;
  since = now;
}

function measure(now) {
  const fps = (count * 1000) / (now - since);
  restart(now);
  if (fps >= GOOD_FPS) return (slow = 0);
  if (size < SIZES.length - 1) size += 1;
  slow = fps < MIN_FPS ? slow + 1 : 0;
  if (slow <= SLOW_SECONDS) return;
  if (relieve()) return (slow = 0); // the changed background goes first
  isPaused = true;
  tell();
}

function tick(now) {
  frameId = 0;
  if (!drawers.size || isPaused) return;
  frameId = requestAnimationFrame(tick);
  if (now - lastDraw < STEP_MS - 4) return;
  lastDraw = now;
  count += 1;
  drawers.forEach((draw) => draw());
  if (now - since >= 1000) measure(now);
}

function start() {
  if (frameId || !drawers.size || isPaused) return;
  restart(performance.now());
  slow = 0;
  frameId = requestAnimationFrame(tick);
}
// A hidden page gets no pictures; that says nothing about the speed.
document.addEventListener("visibilitychange", () => {
  restart(performance.now());
  slow = 0;
});

/** Calls draw() for every picture until the returned function is called. */
export function addDrawer(draw) {
  drawers.add(draw);
  start();
  return () => drawers.delete(draw);
}
export const isFilterPaused = () => isPaused;
export function onFilterPause(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
/** Another try, after someone chose a filter. */
export function resumeFilters() {
  if (!isPaused) return;
  isPaused = false;
  tell();
  start();
}
