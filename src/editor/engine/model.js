import { createId } from "../../lib/utils.js";
import { FORMATS, NEUTRAL_COLOR } from "./presets.js";
import { averageSpeed, clamp, itemEnd, sourceLength, sourceTime, valueAt } from "./time.js";

/** The project and every edit. Each edit takes a project and returns a new one, so undo is simple. */
export const MIN_LENGTH = 0.1;
export const isMediaItem = (item) => item.type === "video" || item.type === "audio";
export const hasSound = isMediaItem;
export const isVisualTrack = (track) => track.kind !== "audio";
const TRACK_FOR = { video: "video", image: "overlay", shape: "overlay", sticker: "overlay", text: "text", audio: "audio" };

export function createProject(name, mode = "youtube") {
  return {
    id: createId(12),
    name,
    mode,
    formats: { youtube: "youtube", instagram: "reels" }, // remembered for each mode
    fps: { youtube: 30, instagram: 30 },
    use4K: false,
    normalize: true,
    background: "#000000",
    tracks: [
      { id: "v1", kind: "video", name: "Video" },
      { id: "o1", kind: "overlay", name: "Overlay" },
      { id: "t1", kind: "text", name: "Text" },
      { id: "a1", kind: "audio", name: "Audio" },
    ],
    items: [],
    chapters: [],
    updatedAt: Date.now(),
  };
}

export const formatOf = (project) => ({ id: project.formats[project.mode], ...FORMATS[project.formats[project.mode]] });
export const projectLength = (project) => project.items.reduce((end, item) => Math.max(end, itemEnd(item)), 0);
export const itemById = (project, id) => project.items.find((item) => item.id === id);
const byStart = (a, b) => a.start - b.start;
export const itemsOn = (project, trackId) => project.items.filter((item) => item.trackId === trackId).sort(byStart);

const TEXT = {
  font: "Arial", size: 0.07, color: "#ffffff", weight: "bold", italic: false, align: "center", uppercase: false,
  outlineWidth: 0, outlineColor: "#000000", shadow: 30, shadowColor: "#000000", box: 0, boxColor: "#000000",
  animIn: "fade", animOut: "fade", animTime: 0.4, highlight: "", words: null, isCaption: false,
};

export function createItem(type, props) {
  return {
    id: createId(10), type, start: 0, duration: 5, in: 0, speed: [1], reverse: false, keepPitch: true,
    x: 0.5, y: 0.5, w: 1, h: 1, scale: 1, rotation: 0, opacity: 1, radius: 0,
    fit: "blur", crop: { left: 0, right: 0, top: 0, bottom: 0 }, flipX: false, flipY: false, faceTrack: null,
    color: structuredClone(NEUTRAL_COLOR),
    chroma: { on: false, color: "#00ff00", similarity: 30, smooth: 10 },
    backdrop: { mode: "none", color: "#14213d", blur: 60, maskId: "" },
    volume: 1, fadeIn: 0, fadeOut: 0, denoise: 0, isMusic: false, duck: 0, loop: false,
    transition: { type: "none", duration: 0.6 }, keyframes: {},
    ...(type === "text" ? { ...TEXT, w: 0.86, h: 0.3, text: "Your text" } : {}),
    ...(type === "shape" ? { shape: "rect", fill: "#2dd4a7", w: 0.3, h: 0.2 } : {}),
    ...(type === "sticker" ? { text: "⭐", w: 0.2, h: 0.2 } : {}),
    ...props,
  };
}

const withItems = (project, items) => ({ ...project, items });
const replace = (project, id, change) => withItems(project, project.items.map((item) => (item.id === id ? { ...item, ...change(item) } : item)));

export const patchItem = (project, id, patch) => replace(project, id, () => patch);
export const patchItems = (project, test, patch) => withItems(project, project.items.map((item) => (test(item) ? { ...item, ...patch } : item)));

const isFree = (project, trackId, start, duration, ignoreId) =>
  itemsOn(project, trackId).every((item) => item.id === ignoreId || itemEnd(item) <= start + 1e-3 || item.start >= start + duration - 1e-3);

/** First track of the right kind with room at that time; adds a track when there is none. */
export const addItem = (project, item) => addItemTo(project, item, TRACK_FOR[item.type]);
export function addItemTo(project, item, kind) {
  const free = project.tracks.find((t) => t.kind === kind && isFree(project, t.id, item.start, item.duration));
  if (free) return withItems(project, [...project.items, { ...item, trackId: free.id }]);
  const next = addTrack(project, kind);
  const trackId = next.tracks.filter((t) => t.kind === kind).at(-1).id;
  return withItems(next, [...next.items, { ...item, trackId }]);
}

/** A video goes to the main video track: at its own time if there is room, otherwise after the last clip, so it never covers another one. */
export function addVideo(project, item) {
  const main = project.tracks.find((t) => t.kind === "video");
  if (!main || isFree(project, main.id, item.start, item.duration)) return addItem(project, item);
  return addItem(project, { ...item, start: Math.max(...itemsOn(project, main.id).map(itemEnd)) });
}

/** Tracks later in the list are drawn on top, so new ones go after the last of their kind. */
export function addTrack(project, kind) {
  const same = project.tracks.filter((t) => t.kind === kind);
  const name = `${{ video: "Video", overlay: "Overlay", text: "Text", audio: "Audio" }[kind]} ${same.length + 1}`;
  const at = project.tracks.findLastIndex((t) => t.kind === kind) + 1;
  return { ...project, tracks: project.tracks.toSpliced(at || project.tracks.length, 0, { id: createId(6), kind, name }) };
}

export const patchTrack = (project, id, patch) => ({ ...project, tracks: project.tracks.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
export function removeTrack(project, id) {
  return { ...project, tracks: project.tracks.filter((t) => t.id !== id), items: project.items.filter((i) => i.trackId !== id) };
}

/** Moves a clip; it goes to the nearest free place instead of covering another clip. */
export function moveItem(project, id, start, trackId) {
  const item = itemById(project, id);
  const target = project.tracks.find((t) => t.id === trackId && t.kind === TRACK_FOR[item.type])
    || project.tracks.find((t) => t.id === trackId && item.type === "video" && t.kind === "overlay")
    || { id: item.trackId };
  const others = itemsOn(project, target.id).filter((i) => i.id !== id);
  const wanted = Math.max(0, start);
  const places = [wanted, 0, ...others.flatMap((i) => [itemEnd(i), i.start - item.duration])]
    .filter((at) => at >= 0 && isFree(project, target.id, at, item.duration, id))
    .sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted));
  return patchItem(project, id, { start: places[0] ?? wanted, trackId: target.id });
}

const shiftKeys = (keyframes, by, length) =>
  Object.fromEntries(Object.entries(keyframes).map(([prop, list]) => [prop, list.map((k) => ({ ...k, t: k.t + by })).filter((k) => k.t >= -1e-6 && k.t <= length + 1e-6)]).filter(([, list]) => list.length));

/** Drag an edge. mediaLength limits it to what was recorded. */
export function trimItem(project, id, edge, time, mediaLength = Infinity) {
  const item = itemById(project, id);
  const others = itemsOn(project, item.trackId).filter((i) => i.id !== id);
  const limited = isMediaItem(item) && !item.loop;
  const average = averageSpeed(item);
  const end = itemEnd(item);
  if (edge === "left") {
    const before = others.filter((i) => itemEnd(i) <= item.start + 1e-3).at(-1);
    const spare = !limited ? Infinity : (item.reverse ? mediaLength - item.in - sourceLength(item) : item.in) / average;
    const start = clamp(time, Math.max(0, before ? itemEnd(before) : 0, item.start - spare), end - MIN_LENGTH);
    const cut = start - item.start;
    return patchItem(project, id, {
      start, duration: item.duration - cut,
      in: item.reverse || !limited ? item.in : Math.max(0, item.in + cut * average),
      keyframes: shiftKeys(item.keyframes, -cut, item.duration - cut),
    });
  }
  const after = others.find((i) => i.start >= end - 1e-3);
  const spare = !limited ? Infinity : (item.reverse ? item.in : mediaLength - item.in - sourceLength(item)) / average;
  const newEnd = clamp(time, item.start + MIN_LENGTH, Math.min(after ? after.start : Infinity, end + Math.max(0, spare)));
  const duration = newEnd - item.start;
  return patchItem(project, id, {
    duration,
    in: item.reverse && limited ? Math.max(0, item.in + (item.duration - duration) * average) : item.in,
    keyframes: shiftKeys(item.keyframes, 0, duration),
  });
}

const partOfRamp = (item, from, to) =>
  item.speed.length === 1 ? item.speed : item.speed.map((_, i) => {
    const f = (from + ((to - from) * i) / (item.speed.length - 1)) * (item.speed.length - 1);
    const k = Math.min(item.speed.length - 2, Math.floor(f));
    return item.speed[k] + (item.speed[k + 1] - item.speed[k]) * (f - k);
  });

export function splitItem(project, id, time) {
  const item = itemById(project, id);
  const cut = time - item.start;
  if (cut < MIN_LENGTH || item.duration - cut < MIN_LENGTH) return project;
  const middle = Object.fromEntries(Object.keys(item.keyframes).map((prop) => [prop, valueAt(item, prop, cut)]));
  const keysWith = (keys, t) => Object.fromEntries(Object.entries(middle).map(([prop, v]) => {
    const list = (keys[prop] || []).filter((k) => Math.abs(k.t - t) > 1e-3);
    return [prop, [...list, { t, v, ease: "smooth" }].sort((a, b) => a.t - b.t)];
  }));
  const f = cut / item.duration;
  const left = { ...item, duration: cut, fadeOut: 0, speed: partOfRamp(item, 0, f), keyframes: keysWith(shiftKeys(item.keyframes, 0, cut), cut) };
  const right = {
    ...item, id: createId(10), start: time, duration: item.duration - cut, fadeIn: 0, transition: { ...item.transition, type: "none" },
    speed: partOfRamp(item, f, 1), keyframes: keysWith(shiftKeys(item.keyframes, -cut, item.duration - cut), 0),
  };
  if (isMediaItem(item)) {
    const at = sourceTime(item, cut);
    if (item.reverse) left.in = at;
    else right.in = at;
  }
  if (item.words) {
    left.words = item.words.filter((w) => w.t < cut);
    right.words = item.words.filter((w) => w.t >= cut).map((w) => ({ ...w, t: w.t - cut }));
    left.text = left.words.map((w) => w.text).join(" ");
    right.text = right.words.map((w) => w.text).join(" ");
  }
  return withItems(project, project.items.flatMap((i) => (i.id === id ? [left, right] : [i])));
}

export const removeItem = (project, id) => withItems(project, project.items.filter((item) => item.id !== id));

/** Deletes the clip and moves later clips on that track back, so no gap is left. */
export function rippleDelete(project, id) {
  const gone = itemById(project, id);
  return withItems(project, removeItem(project, id).items.map((item) =>
    item.trackId === gone.trackId && item.start >= itemEnd(gone) - 1e-3 ? { ...item, start: item.start - gone.duration } : item));
}

export function duplicateItem(project, id) {
  const item = itemById(project, id);
  const copy = { ...structuredClone(item), id: createId(10) };
  const next = withItems(project, [...project.items, copy]);
  return [moveItem(next, copy.id, itemEnd(item), item.trackId), copy.id];
}

/** Swaps the clip with its neighbour. direction: -1 earlier, 1 later. */
export function reorderItem(project, id, direction) {
  const list = itemsOn(project, itemById(project, id).trackId);
  const at = list.findIndex((i) => i.id === id);
  const other = list[at + direction];
  if (!other) return project;
  const [first, second] = direction > 0 ? [list[at], other] : [other, list[at]];
  const gap = second.start - itemEnd(first);
  return replace(replace(project, second.id, () => ({ start: first.start })), first.id, () => ({ start: first.start + second.duration + gap }));
}

/** New speed keeps the same part of the recording, so the clip gets longer or shorter. Later clips move along. */
export function setSpeed(project, id, speed) {
  const item = itemById(project, id);
  const duration = Math.max(MIN_LENGTH, sourceLength(item) / averageSpeed({ ...item, speed }));
  const change = duration - item.duration;
  const stretch = duration / item.duration;
  const keyframes = Object.fromEntries(Object.entries(item.keyframes).map(([p, list]) => [p, list.map((k) => ({ ...k, t: k.t * stretch }))]));
  return withItems(project, project.items.map((i) => {
    if (i.id === id) return { ...i, speed, duration, keyframes };
    return i.trackId === item.trackId && i.start >= itemEnd(item) - 1e-3 ? { ...i, start: i.start + change } : i;
  }));
}

/** Changes a value. If the property is animated, it sets the keyframe at this moment instead. */
export function setValue(project, id, prop, value, time) {
  const item = itemById(project, id);
  return item.keyframes[prop]?.length ? setKeyframe(project, id, prop, value, time) : patchItem(project, id, { [prop]: value });
}

export function setKeyframe(project, id, prop, value, time, ease = "smooth") {
  return replace(project, id, (item) => {
    const t = clamp(time - item.start, 0, item.duration);
    const others = (item.keyframes[prop] || []).filter((k) => Math.abs(k.t - t) > 0.02);
    return { keyframes: { ...item.keyframes, [prop]: [...others, { t, v: value, ease }].sort((a, b) => a.t - b.t) } };
  });
}

export function removeKeyframe(project, id, prop, time) {
  return replace(project, id, (item) => {
    const left = item.keyframes[prop].filter((k) => Math.abs(k.t - (time - item.start)) > 0.02);
    const { [prop]: _, ...rest } = item.keyframes;
    return left.length ? { keyframes: { ...rest, [prop]: left } } : { keyframes: rest, [prop]: valueAt(item, prop, time - item.start) };
  });
}

/** Spreads the words of an edited caption over its time, longer words getting more. */
export function timeWords(text, duration) {
  const words = text.split(/\s+/).filter(Boolean);
  const total = words.reduce((sum, w) => sum + w.length + 2, 0);
  let t = 0;
  return words.map((word) => {
    const d = (duration * (word.length + 2)) / total;
    t += d;
    return { t: t - d, d, text: word };
  });
}

/** Nearest snapping point: clip edges, playhead, chapters and the half-second grid. */
export function snapTime(project, time, { ignoreId, playhead, reach }) {
  const points = [0, playhead, Math.round(time * 2) / 2, ...project.chapters.map((c) => c.t)];
  for (const item of project.items) if (item.id !== ignoreId) points.push(item.start, itemEnd(item));
  const best = points.reduce((a, b) => (Math.abs(b - time) < Math.abs(a - time) ? b : a));
  return Math.abs(best - time) <= reach ? best : time;
}

/** Chapter list for a YouTube description. YouTube needs the first one at 0:00. */
export function chapterText(project, format) {
  const list = [...project.chapters].sort((a, b) => a.t - b.t);
  if (list.length && list[0].t >= 1) list.unshift({ t: 0, title: "Intro" });
  return list.map((c, i) => `${format(i ? c.t : 0)} ${c.title}`).join("\n");
}

/** Pushes everything later to make room for an intro. */
export const shiftAll = (project, by) => ({
  ...project,
  items: project.items.map((i) => ({ ...i, start: i.start + by })),
  chapters: project.chapters.map((c) => ({ ...c, t: c.t + by })),
});
