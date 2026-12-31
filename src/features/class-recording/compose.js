import { BORDER, BORDER_TURN_MS, HEIGHT, PALETTES, WIDTH } from "./config.js";
import { overlayBox } from "./overlay.js";

/** The camera's outline, moved inwards by inset. A circle in a wide or tall ratio becomes an oval. */
function outline(ctx, { x, y, w, h }, { shape, radius }, inset) {
  const [iw, ih] = [w - inset * 2, h - inset * 2];
  const corner = Math.max(0, (Math.min(w, h) * radius) / 100 - inset);
  ctx.beginPath();
  ctx.roundRect(x + inset, y + inset, iw, ih, shape === "circle" ? { x: iw / 2, y: ih / 2 } : corner);
}

/** Where the ring's gradient starts. It turns slowly, or stands still for people who prefer less motion. */
export const borderAngle = (look) => (look.isStill ? 0 : ((performance.now() % BORDER_TURN_MS) / BORDER_TURN_MS) * Math.PI * 2);

/** A thin ring of light around the camera. */
function drawBorder(ctx, box, look) {
  const ring = ctx.createConicGradient(borderAngle(look), box.x + box.w / 2, box.y + box.h / 2);
  const { colors } = PALETTES[look.palette];
  [...colors, colors[0]].forEach((color, i) => ring.addColorStop(i / colors.length, color));
  outline(ctx, box, look, BORDER / 2);
  ctx.lineWidth = BORDER;
  ctx.strokeStyle = ring;
  ctx.stroke();
}

/** One frame of the class: the whole screen, the camera on top. screen and camera: { source, width, height } or nothing. */
export function drawClass(ctx, screen, camera, look) {
  const size = ctx.canvas.width / WIDTH;
  ctx.setTransform(size, 0, 0, size, 0, 0);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  if (screen) {
    const scale = Math.min(WIDTH / screen.width, HEIGHT / screen.height);
    const [w, h] = [Math.round(screen.width * scale), Math.round(screen.height * scale)];
    ctx.imageSmoothingQuality = scale > 1 ? "high" : "medium"; // "high" is slower and only helps when enlarging
    ctx.drawImage(screen.source, Math.round((WIDTH - w) / 2), Math.round((HEIGHT - h) / 2), w, h);
  }
  if (!camera) return;
  const box = overlayBox(look);
  const scale = Math.min(camera.width / box.w, camera.height / box.h);
  const [w, h] = [box.w * scale, box.h * scale];
  ctx.imageSmoothingQuality = "high";
  ctx.save();
  outline(ctx, box, look, look.hasBorder ? BORDER / 2 : 0); // ends under the ring, so no camera edge shows outside it
  ctx.clip();
  ctx.drawImage(camera.source, (camera.width - w) / 2, (camera.height - h) / 2, w, h, box.x, box.y, box.w, box.h);
  ctx.restore();
  if (look.hasBorder) drawBorder(ctx, box, look);
}
