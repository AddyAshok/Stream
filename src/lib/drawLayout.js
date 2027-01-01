import { drawChannelBadge } from "./channelBadge.js";
import { drawCover, drawPersonTile, drawScreenTile, nameLabelSpace, SCREEN_HEADER } from "./canvasTiles.js";
import { sharersFirst } from "./buildTiles.js";
import { FORMATS, recordLayout } from "./recordLayout.js";

const helpers = new WeakMap(); // ctx -> its helper canvases

const newCanvas = () => (typeof document === "undefined" ? new OffscreenCanvas(1, 1) : document.createElement("canvas")); // also runs in a worker

function helpersFor(ctx) {
  if (!helpers.has(ctx)) {
    helpers.set(ctx, { blur: newCanvas(), layer: newCanvas() });
  }
  return helpers.get(ctx);
}

function drawBackground(ctx, { color, image }, width, height) {
  ctx.fillStyle = color || "#000";
  ctx.fillRect(0, 0, width, height);
  if (image) drawCover(ctx, image, { x: 0, y: 0, width, height });
}

/** The same box, smaller, around its own centre. */
function resize({ x, y, width, height }, percent) {
  const w = (width * percent) / 100;
  const h = (height * percent) / 100;
  return { x: x + (width - w) / 2, y: y + (height - h) / 2, width: w, height: h };
}

/**
 * Draws one frame of the meeting. The previews and both recordings use exactly this function.
 * Everything is laid out at full recording size and scaled to the canvas, so a small preview
 * is a true miniature of the recording.
 *
 * everyone: person tiles from buildTiles.js
 * options: { screens, largeId, background, transparency, phoneFit, badges, badge, frameSize, videoFor, sharesById, isFull, frame }
 * onVideo, onRing: called instead of drawing the videos and turning lines; see wideStageGl.js.
 */
export function drawLayout(ctx, format, everyone, options) {
  const { screens, largeId, background, transparency, phoneFit, badges, badge, frameSize, videoFor, sharesById, isFull, frame: ownFrame, filters, onVideo, onRing } = options;
  const participants = screens.length ? sharersFirst(everyone) : everyone; // as in the room
  const [width, height] = FORMATS[format];
  const scale = ctx.canvas.width / width;
  const { blur, layer } = helpersFor(ctx);
  const largeIndex = participants.findIndex((p) => p.id === largeId);
  const shares = sharesById && participants.every((p) => p.id in sharesById) ? participants.map((p) => sharesById[p.id]) : null;
  const boxes = recordLayout(format, participants.length, screens.length, largeIndex, { shares, isFull, frame: ownFrame, keys: participants.map((p) => p.key) });

  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  drawBackground(ctx, background, width, height);
  screens.forEach((screen, i) => drawScreenTile(ctx, screen, videoFor(screen), boxes.screens[i], onVideo));

  const drawPeople = (target) =>
    participants.forEach((person, i) => {
      drawPersonTile(target, person, videoFor(person), resize(boxes.tiles[i], frameSize), { format, phoneFit, badges, filters, scratch: blur, onVideo, onRing });
    });
  // On top of everything, so see-through tiles keep a clear badge.
  const drawBadges = () => {
    if (!badge) return;
    const frame = { x: 0, y: 0, width, height };
    const minHeight = 26;
    boxes.screens.forEach((box) => drawChannelBadge(ctx, badge, { ...box, y: box.y + SCREEN_HEADER, height: box.height - SCREEN_HEADER }, { minHeight, frame }));
    participants.forEach((_, i) => {
      const box = resize(boxes.tiles[i], frameSize);
      drawChannelBadge(ctx, badge, box, { minHeight, frame, bottom: nameLabelSpace(box, format) });
    });
  };
  if (!transparency) {
    drawPeople(ctx);
    return drawBadges();
  }

  // See-through tiles: draw them solid on their own layer first, then blend that layer once.
  if (layer.width !== ctx.canvas.width) Object.assign(layer, { width: ctx.canvas.width, height: ctx.canvas.height });
  const layerCtx = layer.getContext("2d");
  layerCtx.setTransform(1, 0, 0, 1, 0, 0);
  layerCtx.clearRect(0, 0, layer.width, layer.height);
  layerCtx.setTransform(scale, 0, 0, scale, 0, 0);
  drawPeople(layerCtx);
  ctx.globalAlpha = 1 - transparency / 100;
  ctx.drawImage(layer, 0, 0, width, height);
  ctx.globalAlpha = 1;
  drawBadges();
}
