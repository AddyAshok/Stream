import { isStrongComputer } from "../../lib/callQuality.js";
import { setCameraOf } from "../../lib/trackSource.js";

const TOO_SLOW_KEY = "blur-too-slow"; // this computer could not keep up: not offered again in this tab
const wasTooSlow = () => {
  try {
    return sessionStorage.getItem(TOO_SLOW_KEY) === "1";
  } catch {
    return false;
  }
};
/** Needs a strong computer and a browser that also works on the video while the tab is hidden (Chrome, Edge). */
export const canBlur = () => !wasTooSlow() && Boolean(window.MediaStreamTrackProcessor && window.MediaStreamTrackGenerator) && isStrongComputer();

const WIDTH = 256;
const HEIGHT = 144;
const MIN_FPS = 20;
const SLOW_SECONDS = 3;
const TOO_LONG_MS = 1000 / MIN_FPS; // a slow camera alone is no reason to stop
const path = (name) => new URL(`vision/${name}`, document.baseURI).href;

let finder = null; // finds the person; kept for the next time
/** Loads it once. Resolves when startBlur can be used. */
export async function prepareBlur() {
  if (finder) return;
  const { FilesetResolver, ImageSegmenter } = await import("@mediapipe/tasks-vision");
  const made = await ImageSegmenter.createFromOptions(await FilesetResolver.forVisionTasks(path("wasm")), {
    baseOptions: { modelAssetPath: path("selfie_segmenter.tflite"), delegate: "CPU" },
    runningMode: "VIDEO",
    outputConfidenceMasks: true,
    outputCategoryMask: false,
  });
  if (finder) made.close();
  else finder = made;
}
export const isBlurReady = () => Boolean(finder);

/** isRead: the pixels are needed in memory, so keep them there instead of on the graphics chip. */
const newCanvas = (width, height, isRead = false) => {
  const canvas = new OffscreenCanvas(width, height);
  return [canvas, canvas.getContext("2d", { willReadFrequently: isRead })];
};

/**
 * The camera with a soft background, as a video track of the same size and speed.
 * It happens before sending, so nobody gets the clear background.
 */
export function startBlur(camera, onSlow) {
  const [small, smallCtx] = newCanvas(WIDTH, HEIGHT, true);
  const [mask, maskCtx] = newCanvas(WIDTH, HEIGHT);
  const [soft, softCtx] = newCanvas(WIDTH, HEIGHT);
  const [full, ctx] = newCanvas(WIDTH, HEIGHT);
  const shape = new ImageData(WIDTH, HEIGHT);
  const track = new MediaStreamTrackGenerator({ kind: "video" });
  setCameraOf(track, camera);
  const reader = new MediaStreamTrackProcessor({ track: camera, maxBufferSize: 1 }).readable.getReader();
  const writer = track.writable.getWriter();
  let isStopped = false;
  let every = 1; // look for the person in every 1st, 2nd or 3rd picture
  let number = 0;

  function findPerson() {
    finder.segmentForVideo(small, performance.now(), (result) => {
      const values = result.confidenceMasks.at(-1).getAsFloat32Array();
      for (let i = 0; i < values.length; i++) shape.data[i * 4 + 3] = Math.min(255, Math.max(0, (values[i] - 0.25) * 510));
    });
    maskCtx.putImageData(shape, 0, 0);
  }

  function paint(frame) {
    const { displayWidth: width, displayHeight: height } = frame;
    if (full.width !== width || full.height !== height) Object.assign(full, { width, height });
    smallCtx.drawImage(frame, 0, 0, WIDTH, HEIGHT);
    if (number++ % every === 0) findPerson();
    softCtx.filter = "blur(5px)";
    softCtx.drawImage(small, -6, -4, WIDTH + 12, HEIGHT + 8);
    ctx.globalCompositeOperation = "copy";
    ctx.drawImage(mask, 0, 0, width, height);
    ctx.globalCompositeOperation = "source-in";
    ctx.drawImage(frame, 0, 0, width, height);
    ctx.globalCompositeOperation = "destination-over";
    ctx.drawImage(soft, 0, 0, width, height);
  }

  async function run() {
    let since = performance.now();
    let count = 0;
    let busy = 0;
    let slow = 0;
    for (;;) {
      const { value: frame, done } = await reader.read();
      if (done) return;
      if (isStopped) return frame.close();
      const startedAt = performance.now();
      try {
        paint(frame);
        await writer.write(new VideoFrame(full, { timestamp: frame.timestamp }));
      } finally {
        frame.close();
      }
      const now = performance.now();
      count += 1;
      busy += now - startedAt;
      if (now - since < 1000) continue;
      const work = busy / count;
      if (work > 25) every = Math.min(3, every + 1);
      slow = (count * 1000) / (now - since) < MIN_FPS && work > TOO_LONG_MS / 2 ? slow + 1 : 0;
      since = now;
      count = busy = 0;
      if (slow <= SLOW_SECONDS) continue;
      try {
        sessionStorage.setItem(TOO_SLOW_KEY, "1");
      } catch {
        // Storage is blocked: it can be tried again.
      }
      return onSlow();
    }
  }
  run().catch((err) => {
    if (isStopped) return;
    console.warn("Background blur stopped:", err);
    onSlow();
  });
  return {
    track,
    stop() {
      isStopped = true;
      reader.cancel().catch(() => {});
      writer.close().catch(() => {});
      track.stop();
    },
  };
}
