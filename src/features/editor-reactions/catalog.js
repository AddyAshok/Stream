import { createId } from "../../lib/utils.js";
import { EMOJIS as CALL_EMOJIS } from "../reactions/reactions.js";

/**
 * Reactions of the video editor: { id, time, emoji, style, size, duration, sound }.
 * This file has no DOM code: the preview and the export (in a worker) both use it, so they look the same.
 */
const NAMES = { "👏": "Clapping", "🔥": "Fire" }; // plainer names than in the call
const FIRST = ["👏", "❤️", "😂", "🎉", "👍", "🔥", "😮", "🙏", "🤖", "✨", "🧩", "💡", "🐛", "🚀", "✅"];
const ALL = { ...CALL_EMOJIS, "💡": { label: "Idea", notes: [659, 880, 1175] } };
export const EMOJIS = Object.fromEntries([...new Set([...FIRST, ...Object.keys(ALL)])].map((e) => [e, { ...ALL[e], label: NAMES[e] || ALL[e].label }]));

export const STYLES = { float: "Float up", pop: "Pop", bounce: "Bounce", spin: "Spin" };
export const LIMITS = { size: [32, 140], duration: [1, 5] };
export const MAX_REACTIONS = 200;
export const DEFAULTS = { style: "float", size: 96, duration: 2, sound: true };

const clamp = (value, [min, max]) => Math.min(max, Math.max(min, value));

/** Saved data can be damaged or from another version: anything unknown is dropped or gets its default. */
export function cleanReaction(raw) {
  if (!raw || !Object.hasOwn(EMOJIS, raw.emoji) || !(raw.time >= 0) || !Number.isFinite(raw.time)) return null;
  const number = (key) => (Number.isFinite(raw[key]) ? clamp(raw[key], LIMITS[key]) : DEFAULTS[key]);
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : createId(12),
    time: raw.time,
    emoji: raw.emoji,
    style: Object.hasOwn(STYLES, raw.style) ? raw.style : DEFAULTS.style,
    size: number("size"),
    duration: number("duration"),
    sound: raw.sound !== false,
  };
}
export const cleanList = (raw) => (Array.isArray(raw) ? raw.map(cleanReaction).filter(Boolean).slice(0, MAX_REACTIONS) : []);

/** Those on screen at a time. A tiny margin keeps a reaction placed on a frame from missing that frame. */
export const visibleAt = (list, time) => list.filter((r) => time >= r.time - 1e-4 && time < r.time + r.duration);

/** The same place for a reaction every time, spread over the picture so that several do not cover each other. */
function placeOf(id) {
  let hash = 2166136261;
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  hash = (hash ^ (hash >>> 15)) >>> 0;
  return { x: 0.16 + 0.68 * ((hash % 997) / 996), y: 0.35 + 0.3 * ((Math.floor(hash / 997) % 991) / 990) };
}

const easeOut = (p) => 1 - (1 - p) ** 3;

/** x and y: share of the picture. rotation: degrees. local: seconds since the reaction started. */
export function poseAt({ id, style, duration }, local) {
  const { x, y } = placeOf(id);
  const start = Math.min(1, local / 0.25);
  const end = Math.min(1, Math.max(0, (duration - local) / 0.3));
  const alpha = Math.min(1, Math.max(0, start * 2)) * end;
  if (style === "float") {
    const p = local / duration;
    return { x: x + Math.sin(p * Math.PI * 3) * 0.015, y: 0.86 - 0.66 * easeOut(p) * 0.6 - 0.66 * p * 0.4, scale: 0.6 + 0.4 * easeOut(start), rotation: Math.sin(p * Math.PI * 4) * 6, alpha };
  }
  if (style === "pop") {
    const p = Math.min(1, local / 0.4);
    return { x, y, scale: (p < 0.6 ? easeOut(p / 0.6) * 1.3 : 1.3 - 0.3 * ((p - 0.6) / 0.4)) * (0.5 + 0.5 * end), rotation: 0, alpha };
  }
  if (style === "bounce") {
    const height = 0.16 * Math.exp(-local * 0.9) * Math.abs(Math.cos(local * Math.PI * 1.6));
    return { x, y: y + 0.12 - height, scale: 1, rotation: 0, alpha };
  }
  return { x, y, scale: easeOut(start) * (0.4 + 0.6 * end), rotation: 360 * local, alpha }; // spin
}

/** Without animation, for people who asked their system for less motion. */
export const stillPose = ({ id }) => ({ ...placeOf(id), scale: 1, rotation: 0, alpha: 1 });

/** Sizes are pixels of a 1080p video, so the preview and a 4K export keep the same proportions. */
export const BASE = 1080;
export const FONT = '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';

/** Export: draws the reactions over a finished frame. */
export function drawReactions(ctx, list, time) {
  const { width, height } = ctx.canvas;
  for (const reaction of visibleAt(list, time)) {
    const { x, y, scale, rotation, alpha } = poseAt(reaction, Math.max(0, time - reaction.time));
    if (alpha <= 0 || scale <= 0) continue;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, x * width, y * height);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;
    ctx.font = `${(reaction.size * Math.min(width, height)) / BASE}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#fff";
    // The page centres a line by the height of its font; the same sum here puts it at the same place.
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = ctx.measureText(reaction.emoji);
    ctx.fillText(reaction.emoji, 0, (up - down) / 2);
    ctx.restore();
  }
}
