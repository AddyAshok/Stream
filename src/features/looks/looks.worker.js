/**
 * Puts looks on the video, away from the page, so the page never waits for it.
 * In: { load: base address, isSquare } | { looks: [{ id, level, isBasic }], tints }, and see lib/videoLoop.js.
 */
import { FaceLandmarker, ImageSegmenter } from "@mediapipe/tasks-vision";
import { createVideoLoop, fail } from "../../lib/videoLoop.js";
import { openFinder } from "../../lib/visionInWorker.js";
import { BROWS, EYES, LIPS, MOUTH, OVAL } from "../ar/contours.js";
import { createSteady, faceFromMesh, pointOf } from "../ar/face.js";
import { lookOf } from "./list.js";
import { createLookRenderer } from "./renderer.js";

const LONG_SIDE = { face: 448, person: 256 };
const AREA_WIDTH = 256;
const LOST_MS = 350;
const KEEP = 0.35; // share of the last person mask, against trembling edges
const UNDER_EYES = [
  [33, 7, 163, 144, 145, 153, 154, 155, 133, 244, 233, 232, 231, 230, 229, 228, 31],
  [263, 249, 390, 373, 374, 380, 381, 382, 362, 464, 453, 452, 451, 450, 449, 448, 261],
];
/** What is filled, what is left out again, and where the average color is taken. */
const AREAS = {
  skin: { grow: 1.06, fill: [OVAL], cut: [...EYES, ...BROWS, LIPS], from: [50, 280, 205, 425, 151, 101, 330], blur: 14 },
  eyes: { fill: [...EYES, ...BROWS], cut: [], from: [50, 280], blur: 24 },
  undereye: { fill: UNDER_EYES, cut: [], from: [50, 280, 205, 425], blur: 18 },
  lips: { fill: [LIPS], cut: [MOUTH], from: [0, 17, 37, 267, 84, 314], blur: 30 },
  whites: { fill: [...EYES, MOUTH], cut: [], from: [50, 280], blur: 40 },
};

const canvasOf = (options) => new OffscreenCanvas(16, 16).getContext("2d", options);
const small = { face: canvasOf({ willReadFrequently: true }), person: canvasOf({ willReadFrequently: true }) };
const drawn = { enhance: canvasOf(), natural: canvasOf() };
const finders = {};
const opening = {};
const averages = {};
let base = "";
let isSquare = false;
let looks = [];
let tints = [0, 2];
let renderer = null;
let steady = createSteady();
let seenAt = 0;
let person = null;
let hasStarted = false;

self.onmessage = ({ data }) => {
  if (data.load) ({ load: base, isSquare } = data);
  else if (data.looks) setLooks(data).catch(fail);
  else {
    if ("input" in data) renderer?.forget();
    onLoopMessage(data);
  }
};
const onLoopMessage = createVideoLoop({ isReady: () => hasStarted, paint, maxEvery: 3, minRate: 20 });

const finderOf = (look) => (look.isBasic || !look.area ? "" : look.area === "person" ? "person" : "face");

async function setLooks(data) {
  for (const pack of ["enhance", "natural"]) if (data.looks.find((l) => l.pack === pack)?.id !== looks.find((l) => l.pack === pack)?.id) renderer?.setArea(pack, null), (averages[pack] = null);
  looks = data.looks.map((l) => ({ ...l, area: lookOf(l.id).area }));
  tints = data.tints;
  renderer ??= createLookRenderer(() => new OffscreenCanvas(16, 16));
  if (!renderer) throw new Error("This browser cannot draw looks.");
  const wanted = new Set(looks.map(finderOf).filter(Boolean));
  await Promise.all([...wanted].map((kind) => (opening[kind] ??= open(kind))));
  hasStarted = true;
}

async function open(kind) {
  finders[kind] = await (kind === "face"
    ? openFinder(FaceLandmarker, { base, model: "face_landmarker.task", options: { numFaces: 1 } })
    : openFinder(ImageSegmenter, { base, model: isSquare ? "selfie_segmenter.tflite" : "selfie_segmenter_landscape.tflite", options: { outputConfidenceMasks: true, outputCategoryMask: false } }));
}

function resize({ canvas }, width, height) {
  if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
}
function shrink(frame, kind, width, height) {
  const scale = LONG_SIDE[kind] / Math.max(width, height);
  resize(small[kind], Math.round(width * scale), Math.round(height * scale));
  const { canvas } = small[kind];
  small[kind].drawImage(frame, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function findFace(frame, width, height, now, wanting) {
  const copy = shrink(frame, "face", width, height);
  const mesh = finders.face.detectForVideo(copy, now).faceLandmarks?.[0];
  if (!mesh) {
    if (now - seenAt < LOST_MS) return;
    steady(null);
    return wanting.forEach((l) => renderer.setArea(l.pack, null));
  }
  seenAt = now;
  const face = steady(faceFromMesh(mesh, width, height));
  for (const look of wanting) drawArea(look, face, width, height);
}

function drawArea({ pack, area }, face, width, height) {
  const ctx = drawn[pack];
  const { fill, cut, from, blur, grow = 1 } = AREAS[area]; // grow: up to the hair
  const [w, h] = [AREA_WIDTH, Math.round((AREA_WIDTH * height) / width)];
  resize(ctx, w, h);
  const middle = pointOf(face, 5);
  const trace = (list, color, size = 1) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const i of list) {
      const [x, y] = pointOf(face, i).map((v, axis) => middle[axis] + (v - middle[axis]) * size);
      ctx.lineTo((x / width) * w, (y / height) * h);
    }
    ctx.fill();
  };
  ctx.filter = "none";
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);
  const edge = ((face.size / width) * w) / blur;
  ctx.filter = `blur(${Math.max(0.5, edge)}px)`;
  fill.forEach((list) => trace(list, "#fff", grow));
  ctx.filter = `blur(${Math.max(0.5, edge / 2)}px)`;
  cut.forEach((list) => trace(list, "#000"));
  // The average color, followed slowly.
  const scale = small.face.canvas.width / width;
  const sum = [0, 0, 0];
  for (const i of from) {
    const [x, y] = pointOf(face, i);
    const { data } = small.face.getImageData(Math.round(x * scale) - 1, Math.round(y * scale) - 1, 3, 3);
    for (let k = 0; k < data.length; k++) if (k % 4 < 3) sum[k % 4] += data[k];
  }
  const now = sum.map((v) => v / (from.length * 9 * 255));
  averages[pack] = averages[pack] ? averages[pack].map((old, i) => old * 0.92 + now[i] * 0.08) : now;
  renderer.setArea(pack, ctx.canvas);
}

function findPerson(frame, width, height, now, wanting) {
  const copy = shrink(frame, "person", width, height);
  finders.person.segmentForVideo(copy, now, (result) => {
    const values = result.confidenceMasks.at(-1).getAsFloat32Array();
    const isFirst = person?.length !== values.length;
    if (isFirst) person = new Uint8Array(values.length);
    for (let i = 0; i < values.length; i++) {
      const next = values[i] * 255;
      person[i] = isFirst || Math.abs(next - person[i]) > 130 ? next : person[i] * KEEP + next * (1 - KEEP);
    }
  });
  for (const { pack } of wanting) renderer.setArea(pack, { data: person, width: copy.width, height: copy.height });
}

function paint(frame, isSearch) {
  const { displayWidth: width, displayHeight: height } = frame;
  const now = performance.now();
  const active = looks.filter((l) => l.level > 0);
  if (isSearch) {
    const byFace = active.filter((l) => finderOf(l) === "face");
    const byPerson = active.filter((l) => finderOf(l) === "person");
    if (byFace.length && finders.face) findFace(frame, width, height, now, byFace);
    if (byPerson.length && finders.person) findPerson(frame, width, height, now, byPerson);
  }
  // Intensity 0: the picture as it is, through the same canvas.
  const list = active.length ? active : looks.slice(0, 1);
  const average = active.map((l) => averages[l.pack]);
  return renderer.draw(frame, width, height, list.map((l, i) => ({ ...l, usual: average[i] })), { time: now / 1000, tints });
}
