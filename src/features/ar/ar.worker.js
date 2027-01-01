/**
 * Puts an AR filter on the face, away from the page, so the page never waits for it.
 * In: { load: base address } | { filter: { id, level, finder: "mesh" or "box" } }, and see lib/videoLoop.js.
 */
import { FaceDetector, FaceLandmarker } from "@mediapipe/tasks-vision";
import { createVideoLoop, fail } from "../../lib/videoLoop.js";
import { openFinder } from "../../lib/visionInWorker.js";
import { createMotion, drawArt, REACTION_MS } from "./art.js";
import { BROWS, EYES, LIPS, MOUTH, OVAL } from "./contours.js";
import { createExpressionWatch } from "./expressions.js";
import { createSteady, faceFromBox, faceFromMesh, pointOf } from "./face.js";
import { arFilterOf } from "./list.js";
import { createFacePainter } from "./painter.js";

const LONG_SIDE = 448; // the face is searched in a small copy
const LOST_MS = 350; // a filter stays this long where it was when the face cannot be found
const AREAS = 256; // size of the picture that says what is skin, eye or mouth
const SKIN_POINTS = [50, 280, 205, 425, 151, 101, 330];

const canvasOf = (options) => new OffscreenCanvas(16, 16).getContext("2d", options);
const small = canvasOf({ willReadFrequently: true });
const out = canvasOf();
const layer = canvasOf(); // the drawing alone, when it is half transparent
const areas = canvasOf();
const tiny = canvasOf();
let painter = null;

let base = "";
let filter = null; // { id, level, finder } with its entry from list.js
const finders = new Map(); // kind -> finder
let finder = null;
let finderKind = "";
let isOpening = false;
let hasOpened = false;
let steady = createSteady();
let move = createMotion();
let watch = null;
let face = null;
let skin = null;
let seenAt = 0;
let reactedAt = -Infinity;

self.onmessage = ({ data }) => {
  if (data.load) base = data.load;
  else if (data.filter) setFilter(data.filter);
  else onLoopMessage(data);
};
const onLoopMessage = createVideoLoop({ isReady: () => hasOpened, paint, maxEvery: 3 });

function setFilter(next) {
  const entry = arFilterOf(next.id);
  if (next.id !== filter?.id) {
    move = createMotion();
    watch = entry.when ? createExpressionWatch(entry.when) : null;
    reactedAt = -Infinity;
  }
  filter = { ...entry, ...next };
  open().catch(fail);
}

/** "reactions" is the mesh with the expressions, which cost extra time. Finders stay until the worker ends, so changing is quick. */
async function open() {
  const kindNow = () => (filter.finder === "box" ? "box" : filter.when ? "reactions" : "mesh");
  if (isOpening) return;
  isOpening = true;
  while (finderKind !== kindNow()) {
    const kind = kindNow();
    const made = finders.get(kind) || await (kind === "box"
      ? openFinder(FaceDetector, { base, model: "blaze_face_short_range.tflite", options: {} })
      : openFinder(FaceLandmarker, { base, model: "face_landmarker.task", options: { numFaces: 1, outputFaceBlendshapes: kind === "reactions" } }));
    finders.set(kind, made);
    finder = made;
    finderKind = kind;
    face = null;
    steady = createSteady();
  }
  isOpening = false;
  hasOpened = true;
}

function resize(ctx, width, height) {
  if (ctx.canvas.width !== width || ctx.canvas.height !== height) Object.assign(ctx.canvas, { width, height });
}

function findFace(frame, width, height, now) {
  const scale = LONG_SIDE / Math.max(width, height);
  resize(small, Math.round(width * scale), Math.round(height * scale));
  small.drawImage(frame, 0, 0, small.canvas.width, small.canvas.height);
  const result = finder.detectForVideo(small.canvas, now);
  const mesh = result.faceLandmarks?.[0];
  const box = result.detections?.[0];
  if (!mesh && !box) {
    if (now - seenAt > LOST_MS) face = steady(null);
    return;
  }
  seenAt = now;
  face = steady(mesh ? faceFromMesh(mesh, width, height) : faceFromBox(box.keypoints, width, height));
  if (watch && mesh && watch(face, result.faceBlendshapes?.[0]?.categories || [], now)) reactedAt = now;
  if (filter.shader && mesh) readAreas(width, height);
}

/** Where is skin, where are eyes and teeth, and what color has the skin. */
function readAreas(width, height) {
  const [w, h] = [AREAS, Math.round((AREAS * height) / width)];
  resize(areas, w, h);
  resize(tiny, 24, Math.max(8, Math.round((24 * height) / width)));
  const trace = (list, color) => {
    areas.fillStyle = color;
    areas.beginPath();
    for (const i of list) {
      const [x, y] = pointOf(face, i);
      areas.lineTo((x / width) * w, (y / height) * h);
    }
    areas.fill();
  };
  areas.filter = "none";
  areas.fillStyle = "#000";
  areas.fillRect(0, 0, w, h);
  areas.filter = `blur(${Math.max(1, ((face.size / width) * w) / 14)}px)`;
  trace(OVAL, "#f00");
  areas.filter = "blur(1px)";
  for (const part of [...BROWS, LIPS]) trace(part, "#000");
  for (const eye of EYES) trace(eye, "#0f0");
  trace(MOUTH, "#00f");
  tiny.imageSmoothingQuality = "high";
  tiny.drawImage(small.canvas, 0, 0, tiny.canvas.width, tiny.canvas.height);
  painter.setAreas(areas.canvas, tiny.canvas);
  if (filter.shader !== "tone") return;
  const scale = small.canvas.width / width;
  const sum = [0, 0, 0];
  for (const i of SKIN_POINTS) {
    const [x, y] = pointOf(face, i);
    const { data } = small.getImageData(Math.round(x * scale) - 2, Math.round(y * scale) - 2, 5, 5);
    for (let k = 0; k < data.length; k++) if (k % 4 < 3) sum[k % 4] += data[k];
  }
  const now = sum.map((s) => s / (SKIN_POINTS.length * 25 * 255));
  skin = skin ? skin.map((old, i) => old * 0.9 + now[i] * 0.1) : now;
}

/** Places for painter.js, in steps of the face. */
function marksOf() {
  const [[a, b], [c, d]] = [face.x, face.y];
  const det = a * d - b * c || 1;
  const step = ([x, y]) => [((x - face.origin[0]) * d - (y - face.origin[1]) * c) / det, ((y - face.origin[1]) * a - (x - face.origin[0]) * b) / det];
  const middle = (i, k) => {
    const [p, q] = [step(pointOf(face, i)), step(pointOf(face, k))];
    return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  };
  return { eyeA: middle(33, 133), eyeB: middle(263, 362), nose: middle(98, 327), chin: step(pointOf(face, 152)) };
}

function paint(frame, isSearch) {
  const { displayWidth: width, displayHeight: height } = frame;
  const now = performance.now();
  if (filter.shader && !painter) {
    painter = createFacePainter();
    if (!painter) throw new Error("This browser cannot change the face.");
  }
  resize(out, width, height);
  // Intensity 0 is the normal camera, without any work.
  if (!filter.level) {
    out.drawImage(frame, 0, 0, width, height);
    return out.canvas;
  }
  if (isSearch || !face) findFace(frame, width, height, now);
  const isReady = face && (!filter.mesh || filter.mesh === "better" || face.points); // just changed from the other finder
  const level = filter.level / 100;
  let picture = frame;
  if (isReady && filter.shader) {
    picture = painter.draw(frame, width, height, { kind: filter.shader, level, face, marks: marksOf(), skin: skin || [0.5, 0.5, 0.5] });
    if (filter.shader !== "cartoon") return picture;
  }
  out.drawImage(picture, 0, 0, width, height);
  if (!isReady) return out.canvas;
  const progress = (now - reactedAt) / REACTION_MS;
  const time = now / 1000;
  const state = { time, motion: move(face, time), reaction: progress < 1 ? progress : null };
  if (level === 1) {
    out.save();
    drawArt(out, filter.id, face, state);
    out.restore();
    return out.canvas;
  }
  resize(layer, width, height);
  layer.clearRect(0, 0, width, height);
  layer.save();
  drawArt(layer, filter.id, face, state);
  layer.restore();
  out.globalAlpha = level;
  out.drawImage(layer.canvas, 0, 0);
  out.globalAlpha = 1;
  return out.canvas;
}
