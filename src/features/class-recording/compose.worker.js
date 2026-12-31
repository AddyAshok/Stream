/**
 * Draws the class away from the page, in a steady rhythm: every tick draws, with the last pictures
 * if no new ones have come. So nothing freezes when the screen or the camera is slow, and it goes
 * on while the teacher is in another tab. Chrome slows down a canvas or a stream that belongs to a
 * hidden page, but not messages, so all frames travel as messages.
 * In: { look } | { fps } | { height } | { kind, frame } a new picture | { kind, frame: null } source is gone | { done } a sent frame was used.
 * Out: a finished VideoFrame | { drawn }: frames in the last second.
 */
import { drawClass } from "./compose.js";
import { createGlPainter } from "./composeGl.js";
import { FPS, HEIGHT, WIDTH } from "./config.js";

const MAX_WAITING = 12; // frames the page has not used yet; more would only fill the memory
const frames = { screen: null, camera: null };
let look = null;
let fps = FPS;
let waiting = 0;
let drawn = 0;
let painter = createPainter(HEIGHT);

function createPainter(height) {
  return createGlPainter(height) || create2dPainter(height);
}

function create2dPainter(height) {
  const canvas = new OffscreenCanvas(Math.round((height * WIDTH) / HEIGHT), height);
  const ctx = canvas.getContext("2d", { alpha: false });
  const picture = (frame) => frame && { source: frame, width: frame.displayWidth, height: frame.displayHeight };
  return { canvas, isLost: () => false, draw: (screen, camera, look) => drawClass(ctx, picture(screen), picture(camera), look) };
}

self.onmessage = ({ data }) => {
  if (data.look) look = data.look;
  if (data.fps) fps = data.fps;
  if (data.height && data.height !== painter.canvas.height) painter = createPainter(data.height);
  if (data.done) waiting--;
  if (data.kind) {
    frames[data.kind]?.close();
    frames[data.kind] = data.frame;
  }
};

let next = performance.now();
function tick() {
  if (look && frames.screen && waiting < MAX_WAITING) {
    if (painter.isLost()) painter = create2dPainter(painter.canvas.height); // the graphics driver restarted
    painter.draw(frames.screen, frames.camera, look);
    const frame = new VideoFrame(painter.canvas, { timestamp: Math.round(performance.now() * 1000) });
    waiting++;
    drawn++;
    self.postMessage(frame, [frame]);
  }
  next = Math.max(next + 1000 / fps, performance.now() + 1); // a late frame does not cause a burst
  setTimeout(tick, next - performance.now());
}
tick();
setInterval(() => {
  self.postMessage({ drawn });
  drawn = 0;
}, 1000);
