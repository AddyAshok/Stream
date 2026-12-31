import { tileTheme } from "./tileThemes.js";

// Sizes in recording pixels. The reel is watched on small screens, so its turning line is thicker.
const SIZES = {
  "16:9": { solid: 5, rim: 3 },
  "9:16": { solid: 5, rim: 4 },
};
const RADIUS = 22;
const TURN_MS = 6000;
/** For drawing the turning line of a 16:9 tile elsewhere; see wideStageGl.js. */
export const RING = { width: SIZES["16:9"].rim, radius: RADIUS - SIZES["16:9"].solid };
export const turnOf = (now) => ((now % TURN_MS) / TURN_MS) * 2 * Math.PI;

const inset = (box, by) => ({ x: box.x + by, y: box.y + by, width: box.width - by * 2, height: box.height - by * 2 });

/** Adds evenly spaced colors to a gradient. */
function blend(gradient, colors) {
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
  return gradient;
}

/**
 * A band of the given thickness along the inside of a box: four thin bars and, if rounded, four
 * small corners. Much cheaper than one large ring shape, which matters 30 times a second.
 */
function fillBand(ctx, { x, y, width, height }, thickness, radius, fill) {
  const corner = Math.max(radius, thickness);
  const right = x + width;
  const bottom = y + height;
  ctx.fillStyle = fill;
  ctx.fillRect(x + corner, y, width - corner * 2, thickness);
  ctx.fillRect(x + corner, bottom - thickness, width - corner * 2, thickness);
  ctx.fillRect(x, y + corner, thickness, height - corner * 2);
  ctx.fillRect(right - thickness, y + corner, thickness, height - corner * 2);
  const corners = [[x, y, 1, 1], [right, y, -1, 1], [right, bottom, -1, -1], [x, bottom, 1, -1]];
  for (const [cx, cy, sx, sy] of corners) {
    const at = (dx, dy) => [cx + dx * sx, cy + dy * sy];
    const hole = Math.max(0, radius - thickness);
    ctx.beginPath();
    ctx.moveTo(...at(0, corner));
    ctx.arcTo(...at(0, 0), ...at(corner, 0), radius);
    ctx.lineTo(...at(corner, 0));
    ctx.lineTo(...at(corner, thickness));
    ctx.arcTo(...at(thickness, thickness), ...at(thickness, corner), hole);
    ctx.lineTo(...at(thickness, corner));
    ctx.fill();
  }
}

/** Gradient border and turning gradient, as on the page. Returns the box left for the video and its corner radius.
 * onRing(box, color): somebody else draws the turning line. */
export function drawFrame(ctx, color, outerBox, format, onRing) {
  // Whole pixels keep the thin lines sharp.
  const [x0, y0] = [Math.round(outerBox.x), Math.round(outerBox.y)];
  const box = { x: x0, y: y0, width: Math.round(outerBox.x + outerBox.width) - x0, height: Math.round(outerBox.y + outerBox.height) - y0 };
  const theme = tileTheme(color);
  const { solid, rim } = SIZES[format];
  const ringBox = inset(box, solid);
  const inner = inset(ringBox, rim);

  const edge = blend(ctx.createLinearGradient(box.x, box.y, box.x + box.width, box.y + box.height), theme.edgeColors);
  fillBand(ctx, box, solid, RADIUS, edge);
  const rest = { ...inner, radius: RADIUS - solid - rim };
  if (onRing) {
    onRing(ringBox, color);
    return rest;
  }
  const ring = ctx.createConicGradient(turnOf(performance.now()), box.x + box.width / 2, box.y + box.height / 2);
  blend(ring, theme.ringColors);
  fillBand(ctx, ringBox, rim, RADIUS - solid, ring);
  return rest;
}
