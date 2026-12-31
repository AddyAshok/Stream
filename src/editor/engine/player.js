import { drawProject, visibleAt } from "./compose.js";
import { createGrader } from "./grade.js";
import { projectLength } from "./model.js";
import { clamp, speedAt } from "./time.js";
import { STR } from "../../strings.js";

const RATE = 48000;
const CHUNK = 0.5; // seconds of sound mixed at a time
const AHEAD = 1.5;

/** Live preview: <video> elements for the pictures, the worker's mix for the sound, one clock for both. */
export function createPlayer({ client, onTime, onPlaying, onError }) {
  const pool = new Map(); // clip id -> { video, url }
  const images = new Map();
  const luts = new Map();
  const masks = new Map();
  const grade = createGrader();
  const assets = {
    images, luts, grade,
    maskAt(id, time) {
      const mask = masks.get(id);
      if (!mask) return null;
      const size = mask.width * mask.height;
      const index = clamp(Math.round(time * mask.fps), 0, mask.data.length / size - 1);
      return { width: mask.width, height: mask.height, data: mask.data.subarray(index * size, (index + 1) * size) };
    },
  };
  let project = null;
  let media = new Map();
  let canvas = null;
  let selectedId = "";
  let time = 0;
  let playing = false;
  let context = null;
  let clock = null; // { at: context time, from: timeline time }
  let sources = [];
  let run = 0; // changes when playback restarts, so late sound is dropped
  let frameId = 0;
  let restartTimer;

  const report = (err) => err.message !== "cancelled" && onError(err.message);

  function videoFor(item) {
    const url = media.get(item.mediaId)?.url;
    let entry = pool.get(item.id);
    if (entry && entry.url !== url) {
      entry.video.removeAttribute("src");
      pool.delete(item.id);
      entry = null;
    }
    if (!entry && url) {
      const video = document.createElement("video");
      Object.assign(video, { muted: true, playsInline: true, preload: "auto", src: url });
      video.addEventListener("seeked", () => !playing && draw());
      video.addEventListener("loadeddata", () => !playing && draw());
      entry = { video, url };
      pool.set(item.id, entry);
    }
    return entry?.video;
  }

  function sync() {
    const shown = visibleAt(project, time).filter((s) => s.item.type === "video");
    // Open the next clips a little early, so cuts are clean.
    const soon = playing ? visibleAt(project, time + 1.2).filter((s) => s.item.type === "video" && !shown.some((o) => o.item.id === s.item.id)) : [];
    for (const { item, source, local, move } of shown) {
      const video = videoFor(item);
      if (!video) continue;
      const wanted = clamp(source, 0, (media.get(item.mediaId).duration || 1e9) - 0.02);
      const runs = playing && !item.reverse && !move?.isLeaving;
      if (runs) {
        const rate = clamp(speedAt(item, local), 0.0625, 16);
        if (video.playbackRate !== rate) video.playbackRate = rate;
        if (Math.abs(video.currentTime - wanted) > 0.25 && !video.seeking) video.currentTime = wanted;
        if (video.paused) video.play().catch(() => {});
      } else {
        if (!video.paused) video.pause();
        if (!video.seeking && Math.abs(video.currentTime - wanted) > 0.015) video.currentTime = wanted;
      }
    }
    for (const { item, source } of soon) {
      const video = videoFor(item);
      if (video?.paused && !video.seeking && Math.abs(video.currentTime - source) > 1.5) video.currentTime = Math.max(0, source);
    }
    const used = new Set([...shown, ...soon].map((s) => s.item.id));
    for (const [id, { video }] of pool) {
      if (used.has(id)) continue;
      if (!video.paused) video.pause();
      if (pool.size > 6) {
        video.removeAttribute("src");
        video.load();
        pool.delete(id);
      }
    }
    return shown;
  }

  const framesFrom = (shown, find) => new Map(shown.flatMap(({ item }) => {
    const video = find(item);
    return video?.readyState >= 2 ? [[item.id, { image: video, width: video.videoWidth, height: video.videoHeight }]] : [];
  }));

  /** While paused, the selected text shows without its animation; otherwise a new title would be invisible at its first frame. */
  const settled = () => (playing || !project.items.some((i) => i.id === selectedId && i.type === "text") ? project : {
    ...project, items: project.items.map((i) => (i.id === selectedId ? { ...i, animIn: "none", animOut: "none" } : i)),
  });

  function draw() {
    if (!canvas || !project) return;
    const shown = sync();
    try {
      drawProject(canvas.getContext("2d", { alpha: false }), settled(), time, framesFrom(shown, (item) => pool.get(item.id)?.video), assets);
    } catch (err) {
      report(err);
    }
  }

  function loop() {
    if (!playing) return;
    if (clock) {
      time = clock.from + Math.max(0, context.currentTime - clock.at);
      if (time >= projectLength(project)) {
        time = projectLength(project);
        pause();
        return onTime(time);
      }
      onTime(time);
      draw();
    }
    frameId = requestAnimationFrame(loop);
  }

  function stopSound() {
    run += 1;
    sources.forEach((s) => s.stop());
    sources = [];
    clock = null;
  }

  async function startSound() {
    stopSound();
    const mine = run;
    const from = time;
    let next = from;
    try {
      await context.resume();
      while (mine === run && playing) {
        const now = clock ? clock.from + (context.currentTime - clock.at) : from;
        if (next - now > AHEAD || next > projectLength(project)) {
          await new Promise((r) => setTimeout(r, 100));
          continue;
        }
        const [left, right] = await client.call("sound", { project: soundOnly(project), from: Math.round(next * RATE), count: CHUNK * RATE });
        if (mine !== run) return;
        clock ??= { at: context.currentTime + 0.06, from };
        const buffer = new AudioBuffer({ length: left.length, numberOfChannels: 2, sampleRate: RATE });
        buffer.copyToChannel(left, 0);
        buffer.copyToChannel(right, 1);
        const source = new AudioBufferSourceNode(context, { buffer });
        source.connect(context.destination);
        const at = clock.at + (next - clock.from);
        // Late sound is cut, not delayed, so it stays in step with the picture.
        const late = Math.max(0, context.currentTime - at);
        if (late < CHUNK) source.start(Math.max(at, context.currentTime), late);
        sources = [...sources.slice(-8), source];
        next += CHUNK;
      }
    } catch (err) {
      if (mine === run) {
        pause();
        report(err);
      }
    }
  }

  function play() {
    if (playing || !project?.items.length) return;
    if (time >= projectLength(project) - 0.02) time = 0;
    context ??= new AudioContext({ sampleRate: RATE });
    playing = true;
    onPlaying(true);
    startSound();
    loop();
  }

  function pause() {
    if (!playing) return;
    playing = false;
    cancelAnimationFrame(frameId);
    stopSound();
    onPlaying(false);
    draw();
  }

  return {
    play,
    pause,
    toggle: () => (playing ? pause() : play()),
    get time() {
      return time;
    },
    seek(to) {
      time = clamp(to, 0, Math.max(0, projectLength(project)));
      onTime(time);
      if (playing) startSound();
      draw();
    },
    select(id) {
      selectedId = id;
      if (!playing) draw();
    },
    setCanvas(element) {
      canvas = element;
      draw();
    },
    draw,
    async update(nextProject, list) {
      const soundChanged = project && JSON.stringify(soundOnly(project)) !== JSON.stringify(soundOnly(nextProject));
      project = nextProject;
      media = new Map(list.map((m) => [m.id, m]));
      if (soundChanged && playing) {
        clearTimeout(restartTimer);
        restartTimer = setTimeout(() => playing && startSound(), 250);
      }
      draw();
      for (const m of list) {
        if (m.lut) luts.set(m.id, m.lut);
        if (m.mask) masks.set(m.id, m.mask);
        if (m.kind !== "image" || images.has(m.id)) continue;
        images.set(m.id, null);
        try {
          const image = await createImageBitmap(m.blob);
          images.set(m.id, { image, width: image.width, height: image.height });
          draw();
        } catch {
          onError(STR.player.couldNotBeOpenedAs(m.name));
        }
      }
    },
    /** One exact picture in the given size, for thumbnails and covers. */
    async still(at, width, height) {
      const picture = document.createElement("canvas");
      Object.assign(picture, { width, height });
      const shown = visibleAt(project, at).filter((s) => s.item.type === "video");
      const frames = new Map();
      const { createFrameReader } = await import("./mediaReader.js"); // the same exact frames as in the export
      await Promise.all(shown.map(async ({ item, source }) => {
        const reader = await createFrameReader(media.get(item.mediaId).blob, false);
        try {
          const frame = await reader.get(Math.min(source, media.get(item.mediaId).duration - 0.001));
          if (frame) frames.set(item.id, frame);
        } finally {
          await reader.close();
        }
      }));
      drawProject(picture.getContext("2d"), project, at, frames, assets);
      return picture;
    },
    close() {
      playing = false;
      cancelAnimationFrame(frameId);
      clearTimeout(restartTimer);
      stopSound();
      context?.close();
      pool.forEach(({ video }) => video.removeAttribute("src"));
    },
  };
}

const PARTS = ["id", "type", "trackId", "mediaId", "start", "duration", "in", "speed", "reverse", "keepPitch", "volume", "fadeIn", "fadeOut", "denoise", "isMusic", "duck", "loop"];
/** Only what the mixer needs: small enough to send for every bit of sound. */
export const soundOnly = (project) => ({
  tracks: project.tracks.map(({ id, muted }) => ({ id, muted })),
  items: project.items.filter((i) => i.type === "video" || i.type === "audio").map((item) => ({
    ...Object.fromEntries(PARTS.map((k) => [k, item[k]])), keyframes: { volume: item.keyframes.volume },
  })),
});
