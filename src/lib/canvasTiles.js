import { tileLook } from "./tileLook.js";

const COLORS = { tile: "#1b282e", text: "#e8f0f2", muted: "#ff9a9f" };
const font = (size) => `600 ${size}px system-ui, sans-serif`;

/** object-fit: cover - fills the box from the centre of the video. */
function drawCover(ctx, video, { x, y, width, height }) {
  const scale = Math.max(width / video.videoWidth, height / video.videoHeight);
  const sw = width / scale;
  const sh = height / scale;
  ctx.drawImage(video, (video.videoWidth - sw) / 2, (video.videoHeight - sh) / 2, sw, sh, x, y, width, height);
}

/** object-fit: contain - nothing is cut off. */
function drawContain(ctx, video, { x, y, width, height }) {
  const scale = Math.min(width / video.videoWidth, height / video.videoHeight);
  const w = video.videoWidth * scale;
  const h = video.videoHeight * scale;
  ctx.drawImage(video, x + (width - w) / 2, y + (height - h) / 2, w, h);
}

/**
 * Blurred, darkened copy filling the tile: blur(24px) brightness(0.6), scale(1.1), as on screen.
 * It is drawn at quarter size with a quarter of the blur, which looks the same but costs far
 * less per frame. Without canvas filters (older Safari), a tiny copy scaled up looks similar.
 */
function drawBlurred(ctx, video, box, scratch) {
  const layer = scratch.getContext("2d", { alpha: false });
  const canFilter = "filter" in layer;
  const shrink = canFilter ? 4 : box.width / 32;
  const width = Math.round(box.width / shrink);
  const height = Math.round(box.height / shrink);
  if (scratch.width !== width || scratch.height !== height) Object.assign(scratch, { width, height });
  if (canFilter) layer.filter = `blur(${24 / shrink}px) brightness(0.6)`;
  drawCover(layer, video, { x: -width * 0.05, y: -height * 0.05, width: width * 1.1, height: height * 1.1 });
  if (!canFilter) {
    layer.fillStyle = "rgba(0, 0, 0, 0.4)";
    layer.fillRect(0, 0, width, height);
  }
  ctx.drawImage(scratch, box.x, box.y, box.width, box.height);
}

/** A person's video in the same look as on the page (see tileLook.js). */
function drawPerson(ctx, tile, video, box, scratch) {
  const look = tileLook(tile, { width: video.videoWidth, height: video.videoHeight });
  if (look === "cover") return drawCover(ctx, video, box);
  if (look === "blur") {
    drawBlurred(ctx, video, box, scratch);
  } else {
    ctx.fillStyle = "#000";
    ctx.fillRect(box.x, box.y, box.width, box.height);
  }
  drawContain(ctx, video, box);
}

function drawBadge(ctx, tile, box, size) {
  const inset = size * 0.6;
  const label = tile.micOn ? tile.name : `${tile.name} (mic off)`;
  ctx.font = font(size);
  const width = Math.min(ctx.measureText(label).width + size * 1.4, box.width - inset * 2);
  const x = box.x + inset;
  const y = box.y + box.height - inset - size * 1.8;
  ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
  ctx.beginPath();
  ctx.roundRect(x, y, width, size * 1.8, size * 0.35);
  ctx.fill();
  ctx.fillStyle = tile.micOn ? COLORS.text : COLORS.muted;
  ctx.textAlign = "left";
  ctx.fillText(label, x + size * 0.7, y + size * 0.9, width - size * 1.4);
}

/** Height of the label bar above a shared screen, for a given canvas height. */
export const screenHeader = (canvasHeight) => canvasHeight / 18;

/** The label sits above the shared screen, so it never covers what is being shown. */
function drawScreen(ctx, tile, video, box, size) {
  const header = box.height - (box.width * 9) / 16;
  ctx.font = font(size);
  ctx.fillStyle = COLORS.text;
  ctx.textAlign = "left";
  ctx.fillText(`${tile.name} is sharing their screen`, box.x + size, box.y + header / 2, box.width - size * 2);
  if (video.videoWidth) drawContain(ctx, video, { ...box, y: box.y + header, height: box.height - header });
}

/** Draws one tile (person or shared screen) the way it looks on the page. */
export function drawTile(ctx, tile, video, box, scratch) {
  const size = Math.max(16, Math.min(27, box.height / 14));
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.width, box.height, size * 0.8);
  ctx.clip();
  ctx.fillStyle = COLORS.tile;
  ctx.fillRect(box.x, box.y, box.width, box.height);
  ctx.textBaseline = "middle";
  if (tile.isScreen) {
    drawScreen(ctx, tile, video, box, size);
  } else {
    if (tile.stream && tile.videoOn && video.videoWidth) {
      drawPerson(ctx, tile, video, box, scratch);
    } else {
      ctx.fillStyle = COLORS.text;
      ctx.textAlign = "center";
      ctx.font = font(size * 2);
      ctx.fillText(tile.name, box.x + box.width / 2, box.y + box.height / 2, box.width * 0.9);
    }
    drawBadge(ctx, tile, box, size);
  }
  ctx.restore();
}
