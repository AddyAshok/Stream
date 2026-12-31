import { drawShape, drawText } from "./drawText.js";
import { needsGrade } from "./grade.js";
import { isVisualTrack, itemsOn } from "./model.js";
import { clamp, itemEnd, sourceTime, valueAt } from "./time.js";

/**
 * Draws one moment of the project. The preview and the export use exactly this code.
 *
 * Everything visible at a time, bottom to top: { item, local, source, move }. During a transition
 * the clip before it is still drawn, carrying on (or holding its last frame) under the new one.
 */
export function visibleAt(project, time) {
  const list = [];
  for (const track of project.tracks) {
    if (!isVisualTrack(track) || track.hidden) continue;
    const items = itemsOn(project, track.id);
    items.forEach((item, i) => {
      if (time < item.start || time >= itemEnd(item)) return;
      const local = time - item.start;
      const { type, duration } = item.transition;
      const length = Math.min(duration, item.duration);
      if (type === "none" || local >= length) return list.push(entry(item, local, null));
      const p = local / length;
      const before = items[i - 1];
      if (before && item.start - itemEnd(before) < 0.05) list.push(entry(before, before.duration + local, { type, p, isLeaving: true }));
      list.push(entry(item, local, { type, p, isLeaving: false }));
    });
  }
  return list;
}
const entry = (item, local, move) => ({ item, local, source: item.type === "video" ? sourceTime(item, local) : 0, move });

const smooth = (p) => p * p * (3 - 2 * p);

/** Offsets are a share of the canvas. */
function transitionEffect({ type, p, isLeaving }) {
  const e = smooth(p);
  switch (type) {
    case "fade": return { alpha: isLeaving ? clamp(1 - p * 2, 0, 1) : clamp(p * 2 - 1, 0, 1) };
    case "dissolve": return { alpha: isLeaving ? 1 : p };
    case "slideLeft": return { dx: isLeaving ? -e : 1 - e };
    case "slideRight": return { dx: isLeaving ? e : e - 1 };
    case "slideUp": return { dy: isLeaving ? -e : 1 - e };
    case "whip": return { dx: isLeaving ? -e : 1 - e, blur: Math.sin(p * Math.PI) * 0.02 };
    case "zoom": return isLeaving ? { scale: 1 + e, alpha: 1 - e } : { scale: 0.6 + 0.4 * e, alpha: e };
    case "spin": return isLeaving ? { rotation: e * 90, scale: 1 - e * 0.5, alpha: 1 - e } : { rotation: (e - 1) * 90, scale: 0.5 + e * 0.5, alpha: e };
    case "flash": return { alpha: isLeaving ? Number(p < 0.5) : Number(p >= 0.5), flash: 1 - Math.abs(p - 0.5) * 2 };
    case "glitch": {
      const step = Math.floor(p * 10);
      return { alpha: (isLeaving ? step % 3 !== 0 : step % 3 === 0 || p > 0.8) ? 1 : 0, dx: p < 0.9 ? Math.sin(step * 12.9) * 0.05 : 0 };
    }
    default: return {};
  }
}

/** Face centre (0 to 1) at a time in the original video, or the middle. */
function faceAt(track, time) {
  if (!track?.length) return [0.5, 0.5];
  const next = track.findIndex((f) => f.t > time);
  if (next <= 0) return next ? [track.at(-1).x, track.at(-1).y] : [track[0].x, track[0].y];
  const [a, b] = [track[next - 1], track[next]];
  const p = (time - a.t) / (b.t - a.t);
  return [a.x + (b.x - a.x) * p, a.y + (b.y - a.y) * p];
}

function drawPicture(ctx, { item, source }, frame, w, h, assets) {
  let { image } = frame;
  const { crop, backdrop, color } = item;
  const sw = frame.width * Math.max(0.02, 1 - (crop.left + crop.right) / 100);
  const sh = frame.height * Math.max(0.02, 1 - (crop.top + crop.bottom) / 100);
  let sx = (frame.width * crop.left) / 100;
  let sy = (frame.height * crop.top) / 100;
  let ratio = 1; // graded picture size against the original

  if (needsGrade(item) && assets.grade) {
    ratio = Math.min(1, (Math.max(w / sw, h / sh) * 1.01));
    image = assets.grade(item, image, frame.width * ratio, frame.height * ratio, {
      lut: assets.luts.get(color.lutId),
      mask: backdrop.mode === "none" ? null : assets.maskAt(backdrop.maskId, source),
    });
    ratio = image.width / frame.width;
  }
  const paint = (x, y, a, b, dx, dy, dw, dh) => ctx.drawImage(image, x * ratio, y * ratio, a * ratio, b * ratio, dx, dy, dw, dh);
  const cover = (dw, dh) => {
    const scale = Math.max(dw / sw, dh / sh);
    const [cw, ch] = [dw / scale, dh / scale];
    const [fx, fy] = item.faceTrack && item.fit === "cover" ? faceAt(item.faceTrack, source) : [0.5, 0.5];
    const x = clamp(fx * frame.width - cw / 2, sx, sx + sw - cw);
    const y = clamp(fy * frame.height - ch / 2, sy, sy + sh - ch);
    paint(x, y, cw, ch, -dw / 2, -dh / 2, dw, dh);
  };
  if (item.fit === "cover") return cover(w, h);
  const scale = Math.min(w / sw, h / sh);
  const isLoose = sw * scale < w - 2 || sh * scale < h - 2;
  if (item.fit === "blur" && isLoose && !item.chroma.on && backdrop.mode !== "remove") {
    ctx.save();
    if ("filter" in ctx) ctx.filter = `blur(${Math.round(Math.min(w, h) * 0.03)}px) brightness(0.55)`;
    cover(w * 1.12, h * 1.12);
    ctx.restore();
  }
  paint(sx, sy, sw, sh, (-sw * scale) / 2, (-sh * scale) / 2, sw * scale, sh * scale);
}

/**
 * frames: item id -> { image, width, height } for videos that are ready.
 * assets: { images, luts, maskAt(maskId, time), grade }
 */
export function drawProject(ctx, project, time, frames, assets) {
  const { width: W, height: H } = ctx.canvas;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = project.background;
  ctx.fillRect(0, 0, W, H);
  let flash = 0;
  for (const shown of visibleAt(project, time)) {
    const { item, move } = shown;
    const local = Math.min(shown.local, item.duration);
    const effect = move ? transitionEffect(move) : {};
    flash = Math.max(flash, effect.flash || 0);
    const alpha = valueAt(item, "opacity", local) * (effect.alpha ?? 1);
    if (alpha <= 0) continue;
    const w = item.w * W;
    // Stickers and shapes keep their form when the canvas changes from wide to upright.
    const h = item.type === "sticker" || item.type === "shape" ? item.h * W * (item.type === "sticker" ? 1 : 0.5625) : item.h * H;
    const scale = valueAt(item, "scale", local) * (effect.scale ?? 1);
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.translate((valueAt(item, "x", local) + (effect.dx || 0)) * W, (valueAt(item, "y", local) + (effect.dy || 0)) * H);
    ctx.rotate(((valueAt(item, "rotation", local) + (effect.rotation || 0)) * Math.PI) / 180);
    ctx.scale(scale * (item.flipX ? -1 : 1), scale * (item.flipY ? -1 : 1));
    if (effect.blur && "filter" in ctx) ctx.filter = `blur(${effect.blur * W}px)`;
    if (item.type === "text") drawText(ctx, item, w, Math.min(W, H), move?.isLeaving ? item.duration : local);
    else if (item.type === "shape") drawShape(ctx, item, w, h);
    else if (item.type === "sticker") {
      ctx.font = `${Math.min(w, h) * 0.8}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#fff";
      ctx.fillText(item.text, 0, 0);
    } else {
      const frame = item.type === "image" ? assets.images.get(item.mediaId) : frames.get(item.id);
      if (frame) {
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, (item.radius / 100) * Math.min(w, h));
        ctx.clip();
        drawPicture(ctx, shown, frame, w, h, assets);
      }
    }
    ctx.restore();
  }
  if (flash) {
    ctx.fillStyle = `rgba(255, 255, 255, ${flash})`;
    ctx.fillRect(0, 0, W, H);
  }
}
