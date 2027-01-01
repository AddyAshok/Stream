/**
 * Puts another background behind the person, away from the page, so the page never waits for it.
 * In: { load: base address, model: file name } | { scene: "blur" or a picture's address }, and see lib/videoLoop.js.
 */
import { ImageSegmenter } from "@mediapipe/tasks-vision";
import { createVideoLoop, fail } from "../../lib/videoLoop.js";
import { openFinder } from "../../lib/visionInWorker.js";
import { createPainter } from "./painter.js";

const LONG_SIDE = 256; // the person is searched in a small copy
const KEEP = 0.35; // share of the last mask, against flicker at the edges

const small = new OffscreenCanvas(LONG_SIDE, 144);
const soft = new OffscreenCanvas(LONG_SIDE, 144);
const smallCtx = small.getContext("2d", { willReadFrequently: true });
const softCtx = soft.getContext("2d", { willReadFrequently: true });
const shape = new OffscreenCanvas(LONG_SIDE, 144); // the person, to cut out
const shapeCtx = shape.getContext("2d", { willReadFrequently: true });
let shapeData = null;
let painter = null;
let finder = null;
let scene = ""; // "", "blur" or "picture"
let sceneRun = 0;
let mask = null; // Uint8Array, 255: person

self.onmessage = ({ data }) => {
  if (data.load) load(data.load, data.model).catch(fail);
  else if (data.scene) setScene(data.scene).catch(fail);
  else onLoopMessage(data);
};

async function load(base, model) {
  painter = createPainter();
  if (!painter) throw new Error("This browser cannot draw the background.");
  finder = await openFinder(ImageSegmenter, { base, model, options: { outputConfidenceMasks: true, outputCategoryMask: false } });
}

async function setScene(next) {
  const run = ++sceneRun;
  if (next === "blur") {
    scene = "blur";
    return;
  }
  const response = await fetch(next);
  if (!response.ok) throw new Error(`The background picture is missing (${response.status}).`);
  const picture = await createImageBitmap(await response.blob());
  while (!painter) await new Promise((resolve) => setTimeout(resolve, 50));
  if (run === sceneRun) {
    painter.setScene(picture); // takes the place of the last one
    scene = "picture";
  }
  picture.close();
}

function findPerson() {
  finder.segmentForVideo(small, performance.now(), (result) => {
    const values = result.confidenceMasks.at(-1).getAsFloat32Array();
    const isFirst = mask?.length !== values.length;
    if (isFirst) mask = new Uint8Array(values.length);
    for (let i = 0; i < values.length; i++) {
      const now = values[i] * 255;
      // Clear changes count at once, so a moving hand leaves no shadow.
      mask[i] = isFirst || Math.abs(now - mask[i]) > 130 ? now : mask[i] * KEEP + now * (1 - KEEP);
    }
  });
}

/** The room without the person, soft. Cut out first, or their colors would glow around them. */
function blurRoom(w, h) {
  for (let i = 0; i < mask.length; i++) shapeData.data[i * 4 + 3] = mask[i];
  shapeCtx.putImageData(shapeData, 0, 0);
  smallCtx.globalCompositeOperation = "destination-out";
  smallCtx.filter = "blur(2px)";
  for (let i = 0; i < 2; i++) smallCtx.drawImage(shape, 0, 0);
  smallCtx.filter = "none";
  smallCtx.globalCompositeOperation = "source-over";
  softCtx.clearRect(0, 0, w, h);
  softCtx.filter = "blur(5px)";
  softCtx.drawImage(small, -6, -6, w + 12, h + 12);
}

function paint(frame, isSearch) {
  const { displayWidth: width, displayHeight: height } = frame;
  const scale = LONG_SIDE / Math.max(width, height);
  const [w, h] = [Math.round(width * scale), Math.round(height * scale)];
  if (!shapeData || small.width !== w || small.height !== h) {
    for (const canvas of [small, soft, shape]) Object.assign(canvas, { width: w, height: h });
    mask = null;
    shapeData = new ImageData(w, h);
  }
  if (isSearch || !mask || scene === "blur") smallCtx.drawImage(frame, 0, 0, w, h);
  if (isSearch || !mask) {
    findPerson();
    painter.setMask(mask, w, h);
  }
  if (scene === "blur") {
    blurRoom(w, h);
    painter.setScene(soft);
  }
  return painter.draw(frame, width, height);
}

const onLoopMessage = createVideoLoop({ isReady: () => Boolean(finder && scene), paint }); // not ready: never the clear picture
