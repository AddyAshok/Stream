import { drawSample, HEIGHT, WIDTH } from "../filters/thumbnail.js";
import { drawArt } from "./art.js";
import { stillFace } from "./stillFace.js";

const DOWN = 14; // room for hats

/** What a filter does that has no drawing of its own. Places are in the picture. */
function drawHint(ctx, id) {
  const arrow = (x, y, dx, dy) => {
    const a = Math.atan2(dy, dx);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + dy);
    for (const turn of [2.5, -2.5]) {
      ctx.moveTo(x + dx, y + dy);
      ctx.lineTo(x + dx + Math.cos(a + turn) * 6, y + dy + Math.sin(a + turn) * 6);
    }
    for (const [color, width] of [["#0d1417", 6], ["#ffffff", 3]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  };
  ctx.lineCap = "round";
  if (id === "jaw") arrow(42, 88, 14, 0), arrow(118, 88, -14, 0);
  if (id === "roundface") arrow(56, 84, -14, 0), arrow(104, 84, 14, 0);
  if (id === "nose") arrow(58, 72, 14, 0), arrow(102, 72, -14, 0);
  if (id === "eyes" || id === "bright") {
    for (const x of [72, 88]) {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(x, 64, id === "eyes" ? 7 : 5, 0, 7);
      ctx.fill();
      ctx.fillStyle = "#2b1a14";
      ctx.beginPath();
      ctx.arc(x, 64, id === "eyes" ? 4 : 2.4, 0, 7);
      ctx.fill();
    }
  }
  if (id === "bright") {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(80, 76, 8, 0.25, 2.9);
    ctx.fill();
  }
  if (id === "skin" || id === "tone") {
    ctx.fillStyle = id === "skin" ? "rgba(255,226,206,0.55)" : "rgba(226,160,116,0.75)";
    ctx.beginPath();
    ctx.ellipse(80, 77, 16, 14, 0, 0, 7);
    ctx.fill();
  }
}

/** The cartoon sample person with an AR filter, once. id "": without. */
export function drawArThumbnail(canvas, id) {
  Object.assign(canvas, { width: WIDTH, height: HEIGHT });
  const ctx = canvas.getContext("2d");
  drawSample(ctx, "wall");
  ctx.save();
  ctx.translate(0, DOWN);
  drawSample(ctx, "person");
  ctx.restore();
  drawHint(ctx, id);
  if (id) drawArt(ctx, id, stillFace(80, 50 + DOWN, 24), { time: 1.2, reaction: 0.3 });
}
