import { drawEffect } from "./effect.js";
import { drawExtra } from "./extras.js";
import { coversSides, filterOf } from "./list.js";

export const WIDTH = 160;
export const HEIGHT = 120;

/** A simple cartoon person, not like anyone real. */
export function drawSample(ctx, part) {
  if (part !== "person") {
    const wall = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
    wall.addColorStop(0, "#5aa9c9");
    wall.addColorStop(1, "#e8b27a");
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = "#2f6f58";
    ctx.fillRect(12, 20, 26, 34);
    ctx.fillStyle = "#f6e27f";
    ctx.fillRect(122, 16, 24, 24);
  }
  if (part === "wall") return;
  ctx.fillStyle = "#3d5a98";
  ctx.beginPath();
  ctx.ellipse(80, 124, 42, 36, 0, 0, 7);
  ctx.fill();
  ctx.fillStyle = "#4a2f24";
  ctx.beginPath();
  ctx.arc(80, 46, 25, 0, 7);
  ctx.fill();
  ctx.fillStyle = "#d99a6c";
  ctx.beginPath();
  ctx.ellipse(80, 55, 20, 24, 0, 0, 7);
  ctx.fill();
  ctx.fillStyle = "#2b1a14";
  for (const x of [72, 88]) {
    ctx.beginPath();
    ctx.arc(x, 50, 2.4, 0, 7);
    ctx.fill();
  }
  ctx.strokeStyle = "#8c3b32";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(80, 60, 8, 0.4, 2.7);
  ctx.stroke();
}

/** Draws the sample with a filter once. */
export function drawThumbnail(canvas, id) {
  Object.assign(canvas, { width: WIDTH, height: HEIGHT });
  const ctx = canvas.getContext("2d");
  const area = { x: 0, y: 0, width: WIDTH, height: HEIGHT };
  if (id === "blur") {
    ctx.filter = "blur(6px)";
    drawSample(ctx, "wall");
    ctx.filter = "none";
    return drawSample(ctx, "person");
  }
  drawSample(ctx);
  const filter = filterOf(id);
  if (!filter) return;
  if (filter.effect) {
    const sample = document.createElement("canvas");
    Object.assign(sample, { width: WIDTH, height: HEIGHT });
    drawSample(sample.getContext("2d"));
    drawEffect(ctx, sample, filter.effect, area, area, coversSides(id) ? WIDTH : WIDTH * 2);
  } else drawExtra(ctx, id, area);
}
