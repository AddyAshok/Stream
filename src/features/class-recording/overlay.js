import { CORNERS, HEIGHT, PALETTES, RATIOS, SHAPES, SIZES, WIDTH } from "./config.js";

const KEY = "class-recording-camera";
const MARGIN = 32;
const DEFAULTS = { corner: "bottom-right", isFree: false, x: null, y: null, size: "medium", shape: "rounded", radius: 12, ratio: "1:1", palette: "gold", hasBorder: true };
const pick = (options, value, otherwise) => (Object.hasOwn(options, value) ? value : otherwise);
const clamp = (value, max) => Math.min(max, Math.max(0, value));

/** Camera look from the last class. x and y are set only for a free position. */
export function loadOverlay() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) || {};
    const isPlaced = Number.isFinite(saved.x) && Number.isFinite(saved.y);
    return {
      corner: pick(CORNERS, saved.corner, DEFAULTS.corner),
      isFree: saved.isFree === true,
      x: isPlaced && saved.isFree ? saved.x : null,
      y: isPlaced && saved.isFree ? saved.y : null,
      size: pick(SIZES, saved.size, DEFAULTS.size),
      // "custom": the radius was set by hand. Settings without a ratio are from the first version.
      ...(Object.hasOwn(RATIOS, saved.ratio) && Number.isFinite(saved.radius)
        ? { shape: saved.shape === "custom" ? "custom" : pick(SHAPES, saved.shape, "custom"), radius: Math.min(50, Math.max(0, saved.radius)), ratio: saved.ratio }
        : { shape: DEFAULTS.shape, radius: DEFAULTS.radius, ratio: DEFAULTS.ratio }),
      palette: pick(PALETTES, saved.palette, DEFAULTS.palette),
      hasBorder: saved.hasBorder !== false,
    };
  } catch {
    return DEFAULTS;
  }
}

export function saveOverlay(overlay) {
  try {
    localStorage.setItem(KEY, JSON.stringify(overlay));
  } catch {
    // Storage is blocked: the choice lasts until the page is closed.
  }
}

/** Where the camera is in the video: { x, y, w, h }, always completely inside. */
export function overlayBox({ corner, x, y, size, ratio }) {
  const stretch = Math.sqrt(RATIOS[ratio]);
  const w = Math.round(SIZES[size] * stretch);
  const h = Math.round(SIZES[size] / stretch);
  if (x !== null) return { x: Math.round(clamp(x, WIDTH - w)), y: Math.round(clamp(y, HEIGHT - h)), w, h };
  return {
    x: corner.endsWith("left") ? MARGIN : WIDTH - w - MARGIN,
    y: corner.startsWith("top") ? MARGIN : HEIGHT - h - MARGIN,
    w,
    h,
  };
}

export function nearestCorner({ x, y, w, h }) {
  return `${y + h / 2 < HEIGHT / 2 ? "top" : "bottom"}-${x + w / 2 < WIDTH / 2 ? "left" : "right"}`;
}
