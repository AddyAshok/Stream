import { FaceDetector, FilesetResolver, ImageSegmenter } from "@mediapipe/tasks-vision";
import { STR } from "../../strings.js";

/** Finding faces and people, on this device. The files are part of the app (public/vision). */
const path = (name) => new URL(`vision/${name}`, document.baseURI).href;
const files = () => FilesetResolver.forVisionTasks(path("wasm"));

async function openVideo(blob) {
  const video = document.createElement("video");
  Object.assign(video, { muted: true, playsInline: true, preload: "auto", src: URL.createObjectURL(blob) });
  await new Promise((resolve, reject) => {
    video.onloadeddata = resolve;
    video.onerror = () => reject(new Error(STR.vision.thisVideoCouldNotBe));
  });
  const seek = (time) => new Promise((resolve) => {
    if (Math.abs(video.currentTime - time) < 0.001) return resolve();
    video.onseeked = resolve;
    video.currentTime = time;
  });
  return { video, seek, close: () => { URL.revokeObjectURL(video.src); video.removeAttribute("src"); } };
}

async function scan({ blob, from, to, step, onProgress, signal }, use) {
  const { video, seek, close } = await openVideo(blob);
  try {
    for (let i = 0; from + i * step < to; i++) {
      if (signal.aborted) throw new Error("cancelled");
      await seek(from + i * step);
      await use(video, i, from + i * step);
      onProgress(Math.min(1, (i * step) / (to - from)));
      if (i % 5 === 0) await new Promise((r) => setTimeout(r)); // lets the page breathe
    }
  } finally {
    close();
  }
}

/** Where the largest face is over time: [{ t, x, y }], smoothed so the crop glides. */
export async function trackFace(options) {
  const detector = await FaceDetector.createFromOptions(await files(), { baseOptions: { modelAssetPath: path("blaze_face_short_range.tflite"), delegate: "CPU" }, runningMode: "IMAGE", minDetectionConfidence: 0.4 });
  const found = [];
  try {
    await scan({ ...options, step: 0.4 }, (video, _, t) => {
      const faces = detector.detect(video).detections.map((d) => d.boundingBox);
      const face = faces.sort((a, b) => b.width * b.height - a.width * a.height)[0];
      if (face) found.push({ t, x: (face.originX + face.width / 2) / video.videoWidth, y: (face.originY + face.height / 2) / video.videoHeight });
    });
  } finally {
    detector.close();
  }
  if (!found.length) throw new Error(STR.vision.noFaceWasFoundIn);
  return found.map((f, i) => {
    const near = found.slice(Math.max(0, i - 2), i + 3);
    return { t: f.t, x: near.reduce((s, n) => s + n.x, 0) / near.length, y: near.reduce((s, n) => s + n.y, 0) / near.length };
  });
}

/** A small black and white picture of the person, 10 times per second. */
export async function cutOutPerson(options) {
  const width = 128;
  const height = 128;
  const fps = 10;
  const segmenter = await ImageSegmenter.createFromOptions(await files(), { baseOptions: { modelAssetPath: path("selfie_segmenter.tflite"), delegate: "CPU" }, runningMode: "IMAGE", outputConfidenceMasks: true, outputCategoryMask: false });
  const data = new Uint8Array(Math.ceil(options.to * fps + 1) * width * height);
  const first = Math.floor(options.from * fps) / fps;
  let last = 0;
  try {
    await scan({ ...options, from: first, step: 1 / fps }, (video, _, t) => {
      const result = segmenter.segment(video);
      const mask = result.confidenceMasks.at(-1);
      const values = mask.getAsFloat32Array();
      last = Math.round(t * fps);
      for (let y = 0; y < height; y++) {
        const row = Math.floor((y * mask.height) / height) * mask.width;
        for (let x = 0; x < width; x++) data[(last * height + y) * width + x] = values[row + Math.floor((x * mask.width) / width)] * 255;
      }
      result.close();
    });
  } finally {
    segmenter.close();
  }
  return { width, height, fps, data: data.slice(0, (last + 1) * width * height) };
}
