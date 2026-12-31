import { AudioSample, AudioSampleSink, AudioSampleSource, BufferTarget, CanvasSource, Conversion, Mp4OutputFormat, Output, StreamTarget, canEncodeAudio, canEncodeVideo } from "mediabunny";
import { drawProject, visibleAt } from "./compose.js";
import { RATE, createLimiter, createLoudnessMeter, createNoiseProfiler } from "./dsp.js";
import { createGrader } from "./grade.js";
import { createFrameReader, createSoundReader, decodeSound, openInput } from "./mediaReader.js";
import { LEVEL_RATE, createMixer } from "./mixer.js";
import { projectLength } from "./model.js";
import { AUDIO } from "./presets.js";
import { STR } from "../../strings.js";
import { drawReactions } from "../../features/editor-reactions/catalog.js";
import { mixReactionSounds } from "../../features/editor-reactions/tones.js";

/** Everything slow runs here, so the editor stays quick: reading files, mixing sound and exporting. */
const library = new Map(); // media id -> { blob, duration, hasAudio, levels, noise, lut, mask }
const getMedia = (id) => library.get(id);
const render = createMixer(createSoundReader(getMedia), getMedia);
const cancelled = new Set();
const checkCancel = (id) => {
  if (cancelled.has(id)) throw new Error("cancelled");
};

/** A file in the browser's private file area; long videos do not fit in memory. */
async function openTarget(name) {
  try {
    const folder = await navigator.storage.getDirectory();
    const handle = await folder.getFileHandle(name, { create: true });
    const access = await handle.createSyncAccessHandle();
    access.truncate(0);
    const writable = new WritableStream({
      write: ({ data, position }) => {
        if (access.write(data, { at: position }) < data.byteLength) throw new Error(STR.editorworker.thereIsNotEnoughFree);
      },
    });
    return {
      target: new StreamTarget(writable, { chunked: true }),
      finish: async () => {
        access.flush();
        access.close();
        return { file: name };
      },
      discard: async () => {
        access.close();
        await folder.removeEntry(name).catch(() => {});
      },
    };
  } catch {
    const target = new BufferTarget();
    return { target, finish: async () => ({ blob: new Blob([target.buffer], { type: "video/mp4" }) }), discard: async () => {} };
  }
}

/** Details of a video or sound file: size, length, loudness over time and background noise. */
async function inspect({ blob }, id, progress) {
  const input = openInput(blob);
  if (!(await input.canRead())) throw new Error(STR.editorworker.thisFileTypeIsNot);
  const video = await input.getPrimaryVideoTrack();
  const audio = await input.getPrimaryAudioTrack();
  const duration = await input.computeDuration();
  const result = { duration, hasAudio: Boolean(audio && (await audio.canDecode())) };
  if (video) Object.assign(result, { width: await video.getDisplayWidth(), height: await video.getDisplayHeight() });
  if (!result.hasAudio) return result;

  const sink = new AudioSampleSink(audio);
  const rate = await audio.getSampleRate();
  const levels = new Float32Array(Math.ceil(duration * LEVEL_RATE));
  const profiler = createNoiseProfiler();
  const size = RATE / LEVEL_RATE;
  for (let from = 0; from < duration; from += 10) {
    checkCancel(id);
    const [left, right] = await decodeSound(sink, rate, from, Math.min(duration, from + 10));
    for (let i = 0; i < left.length; i++) left[i] = (left[i] + right[i]) / 2;
    for (let k = 0; k * size < left.length; k++) {
      let sum = 0;
      for (let i = k * size; i < Math.min(left.length, (k + 1) * size); i++) sum += left[i] ** 2;
      const at = Math.round(from * LEVEL_RATE) + k;
      if (at < levels.length) levels[at] = Math.sqrt(sum / size);
    }
    profiler.add(left);
    progress(Math.min(1, (from + 10) / duration));
  }
  return { ...result, levels, noise: profiler.profile() };
}

/** proxy: a small copy for a smooth preview. Otherwise only the file's index is rebuilt, without quality loss, so jumping around works. */
async function convert({ blob, name, proxy }, id, progress) {
  const input = openInput(blob);
  const out = await openTarget(name);
  try {
    const conversion = await Conversion.init({
      input,
      output: new Output({ format: new Mp4OutputFormat({ fastStart: false }), target: out.target }),
      ...(proxy ? { video: { height: 540, codec: "avc", bitrate: 1.5e6, keyFrameInterval: 0.5, fit: "contain" }, audio: { discard: true } } : {}),
    });
    if (!conversion.isValid) throw new Error(STR.editorworker.thisFileCouldNotBe);
    conversion.onProgress = (p) => {
      if (cancelled.has(id)) conversion.cancel();
      progress(p);
    };
    await conversion.execute();
    return await out.finish();
  } catch (err) {
    await out.discard();
    throw err;
  }
}

async function measure(project, from, to, id, progress = () => {}) {
  const meter = createLoudnessMeter();
  const step = RATE * 2;
  for (let at = Math.round(from * RATE); at < to * RATE; at += step) {
    checkCancel(id);
    meter.add(await render(project, at, Math.min(step, Math.ceil(to * RATE - at))));
    progress((at / RATE - from) / (to - from));
  }
  return meter.result();
}

async function loadAssets(project) {
  const images = new Map();
  const luts = new Map();
  for (const [id, media] of library) {
    if (media.kind === "image" && project.items.some((i) => i.mediaId === id)) {
      const image = await createImageBitmap(media.blob);
      images.set(id, { image, width: image.width, height: image.height });
    }
    if (media.lut) luts.set(id, media.lut);
  }
  const maskAt = (id, time) => {
    const mask = library.get(id)?.mask;
    if (!mask) return null;
    const size = mask.width * mask.height;
    const index = Math.min(mask.data.length / size - 1, Math.max(0, Math.round(time * mask.fps)));
    return { width: mask.width, height: mask.height, data: mask.data.subarray(index * size, (index + 1) * size) };
  };
  return { images, luts, maskAt, grade: createGrader() };
}

/** Renders [from, to) of the project to one MP4 (H.264 + AAC). */
async function exportVideo({ project, name, width, height, fps, videoBitrate, audioBitrate, from, to, reactions, reactionSounds }, id, progress) {
  const end = Math.min(to, projectLength(project));
  if (end <= from) throw new Error(STR.editorworker.theTimelineIsEmpty);
  if (!globalThis.VideoEncoder) throw new Error(STR.editorworker.thisBrowserCannotExportVideo);
  if (!(await canEncodeVideo("avc", { width, height, bitrate: videoBitrate, frameRate: fps }))) {
    throw new Error(STR.editorworker.thisDeviceCannotMakeH(width, height, fps));
  }
  if (!(await canEncodeAudio("aac", { numberOfChannels: 2, sampleRate: RATE, bitrate: audioBitrate }))) {
    throw new Error(STR.editorworker.thisBrowserCannotMakeAac);
  }
  let gain = 0;
  let before = null;
  if (project.normalize) {
    before = await measure(project, from, end, id, (p) => progress(p * 0.08, STR.editorworker.measuringSound));
    if (Number.isFinite(before.lufs)) gain = Math.min(20, AUDIO.targetLufs - before.lufs);
  }
  const limit = createLimiter(gain, AUDIO.ceilingDb);
  const out = await openTarget(name);
  const readers = new Map();
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.imageSmoothingQuality = "high";
  const video = new CanvasSource(canvas, { codec: "avc", bitrate: videoBitrate, keyFrameInterval: 2 });
  const audio = new AudioSampleSource({ codec: "aac", bitrate: audioBitrate });
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: false }), target: out.target });
  const after = createLoudnessMeter();
  try {
    const assets = await loadAssets(project);
    output.addVideoTrack(video, { frameRate: fps });
    output.addAudioTrack(audio);
    await output.start();
    const total = Math.max(1, Math.round((end - from) * fps));
    const samples = Math.round((total / fps) * RATE);
    const base = Math.round(from * RATE);
    let sent = 0;
    for (let i = 0; i < total; i++) {
      checkCancel(id);
      if (sent <= (i / fps) * RATE && sent < samples) {
        const count = Math.min(RATE, samples - sent);
        const sound = await render(project, base + sent, count);
        if (reactions && reactionSounds) mixReactionSounds(sound, reactions, base + sent, RATE, 10 ** (gain / 20));
        limit(sound);
        after.add(sound);
        const data = new Float32Array(count * 2);
        data.set(sound[0]);
        data.set(sound[1], count);
        const sample = new AudioSample({ data, format: "f32-planar", numberOfChannels: 2, sampleRate: RATE, timestamp: sent / RATE });
        await audio.add(sample);
        sample.close();
        sent += count;
      }
      const time = from + (i + 0.01) / fps;
      const shown = visibleAt(project, time).filter((s) => s.item.type === "video");
      const frames = new Map();
      for (const { item, source } of shown) {
        if (!readers.has(item.id)) readers.set(item.id, await createFrameReader(getMedia(item.mediaId).blob, item.reverse));
        const media = getMedia(item.mediaId);
        const frame = await readers.get(item.id).get(Math.min(source, media.duration - 0.001));
        if (frame) frames.set(item.id, frame);
      }
      for (const [key, reader] of readers) {
        if (shown.some((s) => s.item.id === key)) continue;
        readers.delete(key);
        await reader.close();
      }
      drawProject(ctx, project, time, frames, assets);
      if (reactions) drawReactions(ctx, reactions, time);
      await video.add(i / fps, 1 / fps);
      if (i % 5 === 0) progress(0.08 + (0.92 * i) / total, STR.editorworker.makingTheVideo);
    }
    await output.finalize();
    const saved = await out.finish();
    return { ...saved, seconds: total / fps, before, after: after.result() };
  } catch (err) {
    await output.cancel().catch(() => {});
    await out.discard();
    throw err;
  } finally {
    for (const reader of readers.values()) await reader.close().catch(() => {});
  }
}

const tasks = {
  library: ({ list }) => {
    library.clear();
    list.forEach((media) => library.set(media.id, media));
  },
  inspect,
  convert,
  exportVideo,
  measure: ({ project }, id, progress) => measure(project, 0, projectLength(project), id, progress),
  sound: async ({ project, from, count, onlySpeech }) => render(project, from, count, { onlySpeech }),
};

self.onmessage = async ({ data: { id, type, cancel, ...args } }) => {
  if (cancel) return cancelled.add(cancel);
  try {
    const result = await tasks[type](args, id, (value, label) => self.postMessage({ id, progress: value, label }));
    self.postMessage({ id, done: true, result }, type === "sound" ? result.map((c) => c.buffer) : []);
  } catch (err) {
    self.postMessage({ id, error: err.message || String(err) });
  }
};
self.postMessage({ ready: true });
