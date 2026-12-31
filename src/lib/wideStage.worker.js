/**
 * Draws the 16:9 recording away from the page, in a steady rhythm. Every tick draws one picture; a
 * person whose video stands still keeps their last one. The page only passes pictures on.
 * In: { scene } | { badgePicture } | { id, frame } | { start, canEncode } | { record } | { finish }
 *     Without the encoder: { sendFrames } | { done } a sent picture was used.
 * Out: { opened } true: encoded | { packet, meta } | { finished } | { failed } | { frame }.
 */
import { RECORDING } from "../config.js";
import { drawRecordedChat, recent } from "../features/reactions/chatDrawing.js";
import { drawLayout } from "./drawLayout.js";
import { createWideGlPainter } from "./wideStageGl.js";
import { FORMATS } from "./recordLayout.js";
import { encoderConfig } from "./wideEncoder.js";

const STEP = 1000 / RECORDING.fps;
const MAX_WAITING = 12; // finished pictures that are not used yet; more would only fill the memory
const MAX_ENCODING = 30;
const MAX_LATE = 100; // ms; pictures are drawn with what is there now, so catching up more would move them against the sound
const WARM_UP_MS = 6000; // some computers need seconds until the first encoded picture
const WARM_UP_PICTURES = 3;
const KEY_EVERY = RECORDING.fps * 2;
const NO_VIDEO = { videoWidth: 0, videoHeight: 0 };
const [WIDTH, HEIGHT] = FORMATS["16:9"];

let painter = createWideGlPainter() || create2dPainter();

function create2dPainter() {
  const canvas = new OffscreenCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.imageSmoothingQuality = "high";
  return {
    canvas,
    isLost: () => false,
    draw(_, __, people, options, finish) {
      drawLayout(ctx, "16:9", people, options);
      finish(ctx);
    },
  };
}

const frames = new Map(); // tile id -> the newest VideoFrame
let scene = null;
let badgePicture = null;
let version = 0; // changes when anything but the videos does
let waiting = 0;
let next = 0;
let encoder = null;
let state = ""; // "" | "warmup" | "recording" | "frames" | "done"
let encoded = 0;

function drop(id) {
  frames.get(id)?.close();
  frames.delete(id);
}
const isOn = (id) => scene?.people.some((t) => t.id === id && t.videoOn) || scene?.screens.some((t) => t.id === id);

self.onmessage = ({ data }) => {
  if (data.done) waiting--;
  else if (data.frame) {
    const { id, frame } = data;
    if (!isOn(id)) return frame.close();
    drop(id);
    // The drawing code asks for a video's size by these names.
    frames.set(id, Object.assign(frame, { videoWidth: frame.displayWidth, videoHeight: frame.displayHeight }));
  } else if (data.scene) {
    scene = data.scene;
    version++;
    for (const id of [...frames.keys()]) if (!isOn(id)) drop(id);
  } else if ("badgePicture" in data) {
    badgePicture?.close();
    badgePicture = data.badgePicture;
    version++;
  } else if (data.start) open(data.canEncode);
  else if (data.sendFrames) begin("frames");
  else if (data.record) {
    encoded = 0; // starts with a key frame
    state = "recording";
  } else if (data.finish) finish();
};

function begin(newState) {
  state = newState;
  if (next) return;
  next = performance.now();
  tick();
}

/** The graphics chip's encoder first. */
async function open(canEncode) {
  for (const hardwareAcceleration of canEncode && self.VideoEncoder ? ["prefer-hardware", "prefer-software"] : []) {
    if (await warmUp(encoderConfig(hardwareAcceleration))) return self.postMessage({ opened: true });
  }
  self.postMessage({ opened: false });
}

/** true when this encoder really delivers pictures. */
async function warmUp(config) {
  const support = await VideoEncoder.isConfigSupported(config).catch(() => null);
  if (!support?.supported) return false;
  return new Promise((resolve) => {
    let isTaken = false;
    let meta = null;
    let outputs = 0;
    const give = (works) => {
      if (isTaken) return;
      isTaken = true;
      clearTimeout(timer);
      if (!works) {
        state = "";
        if (made.state !== "closed") made.close();
        encoder = null;
      }
      resolve(works);
    };
    const timer = setTimeout(() => give(false), WARM_UP_MS);
    const made = new VideoEncoder({
      output(chunk, info) {
        if (info?.decoderConfig) meta = info;
        if (++outputs >= WARM_UP_PICTURES) give(true);
        if (recordFrom === null || chunk.timestamp < recordFrom) return;
        const data = new ArrayBuffer(chunk.byteLength);
        chunk.copyTo(data);
        self.postMessage({ packet: { data, type: chunk.type, at: performance.timeOrigin + chunk.timestamp / 1000, duration: STEP }, meta }, [data]);
      },
      error(err) {
        if (isTaken) self.postMessage({ failed: err.message });
        else give(false);
      },
    });
    made.configure(config);
    encoder = made;
    encoded = 0;
    begin("warmup");
  });
}

async function finish() {
  state = "done";
  await encoder?.flush().catch(() => {});
  self.postMessage({ finished: true });
}

let recordFrom = null; // time of the first recorded picture
function encode() {
  if (encoder?.state !== "configured" || encoder.encodeQueueSize >= (state === "warmup" ? 8 : MAX_ENCODING)) return;
  draw();
  const timestamp = Math.round(next * 1000);
  const frame = new VideoFrame(painter.canvas, { timestamp, duration: Math.round(STEP * 1000) });
  if (state === "recording") recordFrom ??= timestamp;
  encoder.encode(frame, { keyFrame: encoded++ % KEY_EVERY === 0 });
  frame.close();
}

function draw() {
  if (painter.isLost()) painter = create2dPainter(); // the graphics driver restarted
  const isShown = (tile) => scene.shown.includes(tile.id);
  const chat = scene.chat ? recent(scene.chat) : [];
  const options = {
    ...scene.options,
    background: { color: scene.options.background.color, image: null },
    screens: scene.screens.filter(isShown),
    badge: scene.badge && badgePicture ? { ...scene.badge, canvas: badgePicture } : null,
    videoFor: (tile) => frames.get(tile.id) || NO_VIDEO,
  };
  // Chat messages leave by themselves after a while.
  painter.draw(`${version} ${chat.map((m) => m.id)}`, frames, scene.people.filter(isShown), options, (ctx) => drawRecordedChat(ctx, chat, "16:9"));
}

function tick() {
  if (state === "done") return;
  if (state === "warmup" || state === "recording") encode();
  else if (state === "frames" && waiting < MAX_WAITING) {
    draw();
    const frame = new VideoFrame(painter.canvas, { timestamp: Math.round(next * 1000), duration: Math.round(STEP * 1000) });
    waiting++;
    self.postMessage({ frame }, [frame]);
  }
  // Always on the same grid of times. A short delay is caught up, so every picture has its place;
  // after a long one the missed ticks are skipped instead of sent in a burst.
  const now = performance.now();
  next += STEP;
  if (now - next > MAX_LATE) next += STEP * Math.ceil((now - next) / STEP);
  setTimeout(tick, Math.max(0, next - now));
}
