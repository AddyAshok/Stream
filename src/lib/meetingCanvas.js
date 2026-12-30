import { RECORDING } from "../config.js";
import { tileLayout } from "./tileLayout.js";

const COLORS = { page: "#0d1417", tile: "#1b282e", text: "#e8f0f2", muted: "#ff9a9f" };

/** Tab ya window chhupne par requestAnimationFrame ruk jata hai; worker ka timer nahi rukta. */
function startBackgroundTicker(onTick) {
  const code = `setInterval(() => postMessage(0), ${1000 / RECORDING.fps})`;
  const url = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
  const worker = new Worker(url);
  worker.onmessage = onTick;
  return () => {
    worker.terminate();
    URL.revokeObjectURL(url);
  };
}

function drawVideo(ctx, video, x, y, w, h) {
  // object-fit: contain, jaisa screen par hai.
  const scale = Math.min(w / video.videoWidth, h / video.videoHeight);
  const dw = video.videoWidth * scale;
  const dh = video.videoHeight * scale;
  ctx.drawImage(video, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function drawBadge(ctx, tile, x, y, maxWidth, size) {
  const label = tile.micOn ? tile.name : `${tile.name} (mic off)`;
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  const width = Math.min(ctx.measureText(label).width + size * 1.4, maxWidth);
  ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
  ctx.beginPath();
  ctx.roundRect(x, y - size * 1.8, width, size * 1.8, size * 0.35);
  ctx.fill();
  ctx.fillStyle = tile.micOn ? COLORS.text : COLORS.muted;
  ctx.textAlign = "left";
  ctx.fillText(label, x + size * 0.7, y - size * 0.9, width - size * 1.4);
}

function createVideo() {
  const video = document.createElement("video");
  video.muted = true; // audio alag se mix hota hai
  video.playsInline = true;
  return video;
}

/**
 * Chhupa hua canvas jisme saare tiles screen wale layout mein draw hote hain.
 * getTiles() har frame par latest [{ id, stream, name, micOn, videoOn }] deta hai,
 * isliye koi aaye, jaye, mute ho ya screen share kare to recording mein bhi dikhta hai.
 */
export function createMeetingCanvas(getTiles, [width, height]) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: false });
  const gap = width / 120;
  const fontSize = height / 40;
  const videos = new Map(); // tile id -> <video>

  function videoFor(tile) {
    if (!videos.has(tile.id)) videos.set(tile.id, createVideo());
    const video = videos.get(tile.id);
    if (video.srcObject !== tile.stream) {
      video.srcObject = tile.stream;
      video.play().catch(() => {}); // stream jaldi badle to play() cancel hota hai
    }
    return video;
  }

  function drawTile(tile, x, y, w, h) {
    const video = videoFor(tile);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, gap * 1.5);
    ctx.clip();
    ctx.fillStyle = COLORS.tile;
    ctx.fillRect(x, y, w, h);
    ctx.textBaseline = "middle";
    if (tile.stream && tile.videoOn && video.videoWidth) {
      drawVideo(ctx, video, x, y, w, h);
    } else {
      ctx.fillStyle = COLORS.text;
      ctx.textAlign = "center";
      ctx.font = `600 ${fontSize * 2}px system-ui, sans-serif`;
      ctx.fillText(tile.name, x + w / 2, y + h / 2, w * 0.9);
    }
    drawBadge(ctx, tile, x + gap, y + h - gap, w - gap * 2, fontSize);
    ctx.restore();
  }

  function forgetOldVideos(tiles) {
    for (const [id, video] of videos) {
      if (tiles.some((t) => t.id === id)) continue;
      video.srcObject = null;
      videos.delete(id);
    }
  }

  function draw() {
    const tiles = getTiles();
    forgetOldVideos(tiles);
    ctx.fillStyle = COLORS.page;
    ctx.fillRect(0, 0, width, height);
    const { rows, tracks, cells } = tileLayout(tiles.length, true);
    const cellWidth = (width - gap) / tracks;
    const cellHeight = (height - gap) / rows;
    cells.forEach(({ row, start, span }, i) => {
      drawTile(tiles[i], gap + start * cellWidth, gap + row * cellHeight, span * cellWidth - gap, cellHeight - gap);
    });
  }

  // rAF aur worker dono yahan aate hain; 60/144 Hz screen par bhi lagbhag 30 fps hi draw hota hai.
  let lastDraw = 0;
  function drawIfDue() {
    const now = performance.now();
    if (now - lastDraw < 1000 / RECORDING.fps - 4) return;
    lastDraw = now;
    draw();
  }

  let frameId;
  function loop() {
    drawIfDue();
    frameId = requestAnimationFrame(loop);
  }

  draw();
  frameId = requestAnimationFrame(loop);
  const stopTicker = startBackgroundTicker(drawIfDue);
  const stream = canvas.captureStream(RECORDING.fps);

  return {
    videoTrack: stream.getVideoTracks()[0],
    stop() {
      cancelAnimationFrame(frameId);
      stopTicker();
      stream.getTracks().forEach((t) => t.stop());
      videos.forEach((v) => (v.srcObject = null));
    },
  };
}
