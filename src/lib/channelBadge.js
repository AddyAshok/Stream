import { readStore, writeStore } from "./utils.js";

/**
 * The host's YouTube channel badge. It exists only in the host's browser: nothing here is ever
 * sent to participants. One picture of the badge is drawn once and used on the page and in the reel.
 */
export const BADGE_LIMITS = { size: [6, 20], opacity: [30, 100], x: [0, 100], y: [0, 100] };
export const BADGE_NAME_LENGTH = 40;
export const BADGE_POSITIONS = ["top-right", "top-left", "bottom-right", "bottom-left", "custom"];
export const BADGE_SHAPES = ["pill", "rounded", "square"];

const DEFAULTS = {
  show: true,
  name: "", // until the host types one, only an example is shown, never recorded
  logo: "", // small data: URL
  position: "top-right",
  x: 100, // percent, for the custom position
  y: 0,
  size: 10, // height, percent of the tile's height
  opacity: 90,
  background: "#14213d",
  color: "#ffffff",
  shape: "pill",
};

/** Every missing or invalid value becomes its default. */
export function cleanBadge(raw) {
  const from = raw && typeof raw === "object" ? raw : {};
  const oneOf = (key, list) => (list.includes(from[key]) ? from[key] : DEFAULTS[key]);
  const number = (key) => {
    const [min, max] = BADGE_LIMITS[key];
    return Number.isFinite(from[key]) ? Math.min(max, Math.max(min, from[key])) : DEFAULTS[key];
  };
  const matching = (key, pattern) => (typeof from[key] === "string" && pattern.test(from[key]) ? from[key] : DEFAULTS[key]);
  return {
    show: typeof from.show === "boolean" ? from.show : DEFAULTS.show,
    name: typeof from.name === "string" ? from.name.slice(0, BADGE_NAME_LENGTH) : DEFAULTS.name,
    logo: matching("logo", /^data:image\/png;base64,/),
    position: oneOf("position", BADGE_POSITIONS),
    x: number("x"),
    y: number("y"),
    size: number("size"),
    opacity: number("opacity"),
    background: matching("background", /^#[0-9a-f]{6}$/i),
    color: matching("color", /^#[0-9a-f]{6}$/i),
    shape: oneOf("shape", BADGE_SHAPES),
  };
}

const LAST = "badge-last"; // a new room starts with the badge used last

export function loadBadge(roomId) {
  try {
    return cleanBadge(JSON.parse(readStore(`badge-${roomId}`) || readStore(LAST)));
  } catch {
    return cleanBadge(null);
  }
}

export function saveBadge(roomId, settings) {
  const text = JSON.stringify(settings);
  writeStore(`badge-${roomId}`, text);
  writeStore(LAST, text);
}

/** An uploaded picture as a small PNG data: URL, so it fits in the browser's storage. */
export async function readLogo(file) {
  const image = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const scale = Math.min(128 / image.width, 128 / image.height);
  const [w, h] = [image.width * scale, image.height * scale];
  canvas.getContext("2d").drawImage(image, (128 - w) / 2, (128 - h) / 2, w, h);
  return canvas.toDataURL("image/png");
}

const HEIGHT = 128;
const PAD = 36;
const LOGO = 92;

/** Draws the badge once, large. Returns { canvas, url, aspect }, or null when it would be empty. */
export async function paintBadge({ name, logo, background, color, shape }) {
  const text = name.trim();
  let image = null;
  if (logo) {
    image = new Image();
    image.src = logo;
    await image.decode().catch(() => { image = null; });
  }
  if (!text && !image) return null;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const font = "700 62px system-ui, sans-serif";
  ctx.font = font;
  const textWidth = text ? Math.ceil(ctx.measureText(text).width) : 0;
  const logoWidth = image ? LOGO + (text ? 18 : 0) : 0;
  const left = image ? 18 : PAD;
  canvas.width = left + logoWidth + textWidth + (text ? PAD : 18);
  canvas.height = HEIGHT;
  ctx.fillStyle = background;
  ctx.beginPath();
  ctx.roundRect(0, 0, canvas.width, HEIGHT, { pill: HEIGHT / 2, rounded: 26, square: 0 }[shape]);
  ctx.fill();
  if (image) ctx.drawImage(image, left, (HEIGHT - LOGO) / 2, LOGO, LOGO);
  ctx.font = font; // resizing the canvas cleared it
  ctx.fillStyle = color;
  ctx.textBaseline = "middle";
  ctx.fillText(text, left + logoWidth, HEIGHT / 2 + 4);
  return { canvas, url: canvas.toDataURL("image/png"), aspect: canvas.width / HEIGHT };
}

const SAFE = 0.11; // cutting 10% off each side of the video must not remove a badge

/**
 * Where the badge goes inside a tile. area and frame: { x, y, width, height } in the same units.
 * bottom: space kept free for the name label. frame: the whole video, only for recordings; badges
 * of tiles at its edge move inwards, so they survive cropping.
 */
export function badgeBox(area, badge, { bottom = 0, minHeight = 14, frame }) {
  const pad = Math.max(6, Math.min(area.width, area.height) * 0.025);
  let left = area.x + pad;
  let top = area.y + pad;
  let right = area.x + area.width - pad;
  let low = Math.max(top + minHeight, area.y + area.height - pad - bottom);
  if (frame) {
    // A tile almost completely in the cut-off part keeps its badge at its inner side.
    const keepWidth = area.width * 0.3;
    const keepHeight = Math.min(low - top, Math.max(minHeight, area.height * 0.15));
    left = Math.min(Math.max(left, frame.x + frame.width * SAFE), right - keepWidth);
    right = Math.max(Math.min(right, frame.x + frame.width * (1 - SAFE)), left + keepWidth);
    top = Math.min(Math.max(top, frame.y + frame.height * SAFE), low - keepHeight);
    low = Math.max(Math.min(low, frame.y + frame.height * (1 - SAFE)), top + keepHeight);
  }
  const height = Math.min(Math.max(minHeight, (area.height * badge.size) / 100), low - top, (right - left) / badge.aspect);
  const width = height * badge.aspect;
  const isCustom = badge.position === "custom";
  const across = isCustom ? badge.x / 100 : Number(badge.position.endsWith("right"));
  const down = isCustom ? badge.y / 100 : Number(badge.position.startsWith("bottom"));
  return { x: left + (right - left - width) * across, y: top + (low - top - height) * down, width, height };
}

/** Paints the badge into one tile of a recording or preview. */
export function drawChannelBadge(ctx, badge, area, options) {
  const box = badgeBox(area, badge, options);
  ctx.save();
  ctx.globalAlpha = badge.opacity / 100;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(badge.canvas, box.x, box.y, box.width, box.height);
  ctx.restore();
}
