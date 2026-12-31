import { drawCover, drawPersonTile, drawScreenTile } from "./canvasTiles.js";
import { sharersFirst } from "./buildTiles.js";
import { FORMATS, recordLayout } from "./recordLayout.js";

const helpers = new WeakMap(); // ctx -> its helper canvases

function helpersFor(ctx) {
  if (!helpers.has(ctx)) {
    helpers.set(ctx, { blur: document.createElement("canvas"), layer: document.createElement("canvas") });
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
 * options: { screens, largeId, background, transparency, phoneFit, badges, frameSize, videoFor }
 */
export function drawLayout(ctx, format, everyone, options) {
  const { screens, largeId, background, transparency, phoneFit, badges, frameSize, videoFor } = options;
  const participants = screens.length ? sharersFirst(everyone) : everyone; // as in the room
  const [width, height] = FORMATS[format];
  const scale = ctx.canvas.width / width;
  const { blur, layer } = helpersFor(ctx);
  const largeIndex = participants.findIndex((p) => p.id === largeId);
  const boxes = recordLayout(format, participants.length, screens.length, largeIndex);

  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  drawBackground(ctx, background, width, height);
  screens.forEach((screen, i) => drawScreenTile(ctx, screen, videoFor(screen), boxes.screens[i]));

  const drawPeople = (target) =>
    participants.forEach((person, i) => {
      drawPersonTile(target, person, videoFor(person), resize(boxes.tiles[i], frameSize), { format, phoneFit, badges, scratch: blur });
    });
  if (!transparency) return drawPeople(ctx);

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
}
