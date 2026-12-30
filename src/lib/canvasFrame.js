import { tileTheme } from "./tileThemes.js";

// Sizes in recording pixels. solid is also how far the gradient and pipe sit from the tile edge.
// The reel is watched on small screens, so its frame is thicker.
const SIZES = {
  "16:9": { solid: 5, rim: 3, pipe: 14 },
  "9:16": { solid: 5, rim: 4, pipe: 22 },
};
const RADIUS = 22;
const TURN_MS = 6000;
const FLOW_SPEED = 50; // pixels per second
const strips = new Map(); // ready-made pictures of the text, so no text is drawn per frame

const inset = (box, by) => ({ x: box.x + by, y: box.y + by, width: box.width - by * 2, height: box.height - by * 2 });

/** Adds evenly spaced colors to a gradient. */
function blend(gradient, colors) {
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
  return gradient;
}

function codeStrip(theme, height) {
  const key = `${theme.solid} ${height}`;
  if (strips.has(key)) return strips.get(key);
  const strip = document.createElement("canvas");
  const ctx = strip.getContext("2d");
  const font = `700 ${height * 0.86}px Consolas, "Courier New", monospace`;
  ctx.font = font;
  Object.assign(strip, { width: Math.ceil(ctx.measureText(theme.text).width), height }); // also resets ctx
  // Both gradients are part of the picture, so they cost nothing per frame.
  const along = (colors) => blend(ctx.createLinearGradient(0, 0, strip.width, 0), colors);
  ctx.fillStyle = along(theme.pipeColors);
  ctx.fillRect(0, 0, strip.width, height);
  ctx.fillStyle = blend(ctx.createLinearGradient(0, 0, 0, height), ["rgba(3, 5, 6, 0.85)", "rgba(3, 5, 6, 0.25)", "rgba(3, 5, 6, 0.85)"]);
  ctx.fillRect(0, 0, strip.width, height);
  ctx.font = font;
  ctx.fillStyle = along(theme.codeColors);
  ctx.textBaseline = "middle";
  ctx.fillText(theme.text, 0, height / 2);
  strips.set(key, strip);
  return strip;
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

/** One side of the pipe. direction 1: the text moves right (or down), -1: left (or up). */
function drawFlow(ctx, strip, { x, y, length, isVertical }, direction, now) {
  const loop = strip.width;
  const moved = ((now / 1000) * FLOW_SPEED) % loop;
  let from = direction > 0 ? loop - moved : moved;
  ctx.save();
  ctx.translate(x + (isVertical ? strip.height : 0), y);
  if (isVertical) ctx.rotate(Math.PI / 2);
  for (let at = 0; at < length; ) {
    const part = Math.min(loop - from, length - at);
    if (part > 0) ctx.drawImage(strip, from, 0, part, strip.height, at, 0, part, strip.height);
    at += part;
    from = 0;
  }
  ctx.restore();
}

/** Gradient border, turning gradient and code pipe, as on the page. Returns the box left for the video. */
export function drawFrame(ctx, color, outerBox, format) {
  // Whole pixels keep the thin lines sharp.
  const [x0, y0] = [Math.round(outerBox.x), Math.round(outerBox.y)];
  const box = { x: x0, y: y0, width: Math.round(outerBox.x + outerBox.width) - x0, height: Math.round(outerBox.y + outerBox.height) - y0 };
  const theme = tileTheme(color);
  const { solid, rim, pipe } = SIZES[format];
  const now = performance.now();
  const ringBox = inset(box, solid);
  const pipeBox = inset(ringBox, rim);
  const innerRing = inset(pipeBox, pipe);
  const inner = inset(innerRing, rim);

  const ring = ctx.createConicGradient((now / TURN_MS) * 2 * Math.PI, box.x + box.width / 2, box.y + box.height / 2);
  blend(ring, theme.ringColors);
  const edge = blend(ctx.createLinearGradient(box.x, box.y, box.x + box.width, box.y + box.height), theme.edgeColors);

  fillBand(ctx, box, solid, RADIUS, edge);
  fillBand(ctx, ringBox, rim, RADIUS - solid, ring);
  fillBand(ctx, pipeBox, pipe, RADIUS - solid - rim, "#030506");
  fillBand(ctx, innerRing, rim, 0, ring);

  const strip = codeStrip(theme, pipe);
  const { x, y, width, height } = pipeBox;
  const across = { x: x + pipe / 2, length: width - pipe };
  const down = { y: y + pipe, length: height - pipe * 2, isVertical: true };
  drawFlow(ctx, strip, { ...across, y }, 1, now);
  drawFlow(ctx, strip, { ...down, x: x + width - pipe }, 1, now);
  drawFlow(ctx, strip, { ...across, y: y + height - pipe }, -1, now);
  drawFlow(ctx, strip, { ...down, x }, -1, now);
  return inner;
}
