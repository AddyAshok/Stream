import { drawEffect } from "../features/filters/effect.js";
import { drawExtra } from "../features/filters/extras.js";
import { coversSides, filterOf } from "../features/filters/list.js";
import { drawFrame } from "./canvasFrame.js";
import { tileLook } from "./tileLook.js";
import { STR } from "../strings.js";

const COLORS = { tile: "#1b282e", waiting: "#4a4a4a", text: "#e8f0f2", muted: "#ff9a9f" };
const font = (size) => `600 ${size}px system-ui, sans-serif`;
const sizeOf = (source) => [source.videoWidth || source.width, source.videoHeight || source.height];

/** object-fit: cover - fills the box from the centre of a video or image. */
export function drawCover(ctx, source, { x, y, width, height }) {
  const from = coverPart(source, { width, height });
  ctx.drawImage(source, from.x, from.y, from.width, from.height, x, y, width, height);
}

/** The part of a video or image that fills a box. */
function coverPart(source, { width, height }) {
  const [sourceWidth, sourceHeight] = sizeOf(source);
  const scale = Math.max(width / sourceWidth, height / sourceHeight);
  const sw = width / scale;
  const sh = height / scale;
  return { x: (sourceWidth - sw) / 2, y: (sourceHeight - sh) / 2, width: sw, height: sh };
}

/** object-fit: contain - nothing is cut off. The place of the whole picture in a box. */
function containBox(video, { x, y, width, height }) {
  const scale = Math.min(width / video.videoWidth, height / video.videoHeight);
  const w = video.videoWidth * scale;
  const h = video.videoHeight * scale;
  return { x: x + (width - w) / 2, y: y + (height - h) / 2, width: w, height: h };
}

function drawContain(ctx, video, box) {
  const to = containBox(video, box);
  ctx.drawImage(video, to.x, to.y, to.width, to.height);
}

/** Leaves a hole for a video that is drawn elsewhere (wideStageGl.js). */
function leaveHole(ctx, onVideo, hole, box) {
  ctx.clearRect(box.x, box.y, box.width, box.height);
  onVideo(hole);
}
const wholePart = (video) => ({ x: 0, y: 0, width: video.videoWidth, height: video.videoHeight });

/**
 * Blurred, darkened copy filling the tile: blur(24px) brightness(0.6), scale(1.1), as on screen.
 * It is drawn at quarter size with a quarter of the blur, which looks the same but costs far
 * less per frame. Without canvas filters (older Safari), a tiny copy scaled up looks similar.
 */
function drawBlurred(ctx, video, box, scratch) {
  paintBlurred(video, box, scratch);
  ctx.drawImage(scratch, box.x, box.y, box.width, box.height);
}

function paintBlurred(video, box, scratch) {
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
}

/**
 * 16:9 matches the page. A reel uses the blur look for everyone, so nobody is cut, unless the
 * interviewer picks another look for upright phones in the preview (phoneFit).
 */
function lookFor(tile, video, { format, phoneFit }) {
  if (format === "16:9") {
    const fit = phoneFit === "own" ? tile.fit : phoneFit;
    return tileLook({ ...tile, fit }, { width: video.videoWidth, height: video.videoHeight });
  }
  if (tile.deviceType !== "mobile" || tile.landscape || phoneFit === "own") return "blur";
  return phoneFit === "crop" ? "cover" : phoneFit;
}

const EFFECT_SIZE = 960; // longest side while a filter works on the picture

/** The person's filter over their video, as on the page. from, to: the visible part and its place. */
function drawFilter(ctx, id, video, from, to, sides, box) {
  const { effect, extra } = filterOf(id) || {};
  if (effect && sides && coversSides(id)) drawEffect(ctx, sides, effect, { x: 0, y: 0, width: sides.width, height: sides.height }, box, EFFECT_SIZE / 2);
  if (effect) drawEffect(ctx, video, effect, from, to, EFFECT_SIZE);
  if (extra) drawExtra(ctx, id, to);
}

function drawPersonVideo(ctx, tile, video, box, options) {
  const look = lookFor(tile, video, options);
  const { onVideo } = options;
  const filter = options.filters ? tile.filter : "";
  if (onVideo) {
    const { id } = tile;
    if (look === "cover") return leaveHole(ctx, onVideo, { id, filter, from: coverPart(video, box), to: box }, box);
    const to = containBox(video, box);
    const from = wholePart(video);
    if (look === "blur") return leaveHole(ctx, onVideo, { id, filter, from, to, blur: { box, paint: (scratch, frame) => paintBlurred(frame, box, scratch) } }, box);
    ctx.fillStyle = "#000";
    ctx.fillRect(box.x, box.y, box.width, box.height);
    return leaveHole(ctx, onVideo, { id, filter, from, to }, to);
  }
  if (look === "cover") {
    drawCover(ctx, video, box);
    return drawFilter(ctx, filter, video, coverPart(video, box), box);
  }
  if (look === "blur") {
    drawBlurred(ctx, video, box, options.scratch);
  } else {
    ctx.fillStyle = "#000";
    ctx.fillRect(box.x, box.y, box.width, box.height);
  }
  drawContain(ctx, video, box);
  drawFilter(ctx, filter, video, wholePart(video), containBox(video, box), look === "blur" && options.scratch, box);
}

function drawBadge(ctx, tile, box, size) {
  const inset = size * 0.6;
  const label = tile.micOn ? tile.name : STR.canvasTiles.micOff(tile.name);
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

function clipTile(ctx, box, color, radius = 22) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.width, box.height, radius);
  ctx.clip();
  ctx.fillStyle = color;
  ctx.fillRect(box.x, box.y, box.width, box.height);
  ctx.textBaseline = "middle";
}

const labelSize = (height, format) => Math.max(16, Math.min(format === "9:16" ? 36 : 27, height / 12)); // reels are watched on small screens

/** Height at the bottom of a person's tile that the name label uses. */
export const nameLabelSpace = (box, format) => labelSize(box.height, format) * 2.4 + 8;

/** One person in their own frame: video, or a plain tile with the name while there is no picture. */
export function drawPersonTile(ctx, tile, video, outerBox, options) {
  const box = drawFrame(ctx, tile.color, outerBox, options.format, options.onRing);
  const size = labelSize(box.height, options.format);
  const hasPicture = tile.stream && tile.videoOn && video.videoWidth;
  clipTile(ctx, box, tile.stream ? COLORS.tile : COLORS.waiting, box.radius);
  if (hasPicture) {
    drawPersonVideo(ctx, tile, video, box, options);
  } else {
    ctx.fillStyle = COLORS.text;
    ctx.textAlign = "center";
    ctx.font = font(size * 1.8);
    ctx.fillText(tile.name, box.x + box.width / 2, box.y + box.height / 2, box.width * 0.9);
  }
  if (options.badges && !tile.isWaiting) drawBadge(ctx, tile, box, size);
  ctx.restore();
}

export const SCREEN_HEADER = 60;

/** Shared screen, never cropped. The label sits above it, so it covers nothing. */
export function drawScreenTile(ctx, tile, video, box, onVideo) {
  const header = SCREEN_HEADER;
  clipTile(ctx, box, COLORS.tile);
  ctx.font = font(27);
  ctx.fillStyle = COLORS.text;
  ctx.textAlign = "left";
  ctx.fillText(STR.common.screenSharing(tile.name), box.x + 24, box.y + header / 2, box.width - 48);
  if (video.videoWidth) {
    const area = { ...box, y: box.y + header, height: box.height - header };
    const to = containBox(video, area);
    if (onVideo) leaveHole(ctx, onVideo, { id: tile.id, from: wholePart(video), to }, to);
    else drawContain(ctx, video, area);
  }
  ctx.restore();
}
