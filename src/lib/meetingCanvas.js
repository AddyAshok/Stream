import { RECORDING } from "../config.js";
import { drawTile, screenHeader } from "./canvasTiles.js";
import { focusLayout, gridLayout } from "./tileLayout.js";

const BACKGROUND = "#0d1417";

/** requestAnimationFrame stops when the tab or window is hidden; a worker timer does not. */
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

function createVideo() {
  const video = document.createElement("video");
  video.muted = true; // audio is mixed separately
  video.playsInline = true;
  return video;
}

/**
 * Hidden 16:9 canvas with the whole meeting: an equal grid, or one large tile plus a strip.
 * getView() returns the current { tiles, mainId } for every frame, so people joining, leaving,
 * muting or sharing a screen show up in the recording right away. Buttons are never drawn.
 */
export function createMeetingCanvas(getView, [width, height]) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: false });
  const scratch = Object.assign(document.createElement("canvas"), { width: 32, height: 18 });
  const gap = width / 120;
  const videos = new Map(); // tile id -> <video>

  function videoFor(tile) {
    if (!videos.has(tile.id)) videos.set(tile.id, createVideo());
    const video = videos.get(tile.id);
    if (video.srcObject !== tile.stream) {
      video.srcObject = tile.stream;
      video.play().catch(() => {}); // play() is cancelled when the stream changes quickly
    }
    return video;
  }

  function forgetOldVideos(tiles) {
    for (const [id, video] of videos) {
      if (tiles.some((t) => t.id === id)) continue;
      video.srcObject = null;
      videos.delete(id);
    }
  }

  function draw() {
    const { tiles, mainId } = getView();
    forgetOldVideos(tiles);
    ctx.fillStyle = BACKGROUND;
    ctx.fillRect(0, 0, width, height);
    const main = tiles.find((t) => t.id === mainId);
    const others = tiles.filter((t) => t !== main);
    let boxes;
    if (main) {
      const layout = focusLayout(others.length, width, height, gap, main.isScreen ? screenHeader(height) : 0);
      drawTile(ctx, main, videoFor(main), layout.main, scratch);
      boxes = layout.strip;
    } else {
      boxes = gridLayout(others.length, width, height, gap).tiles;
    }
    others.forEach((tile, i) => drawTile(ctx, tile, videoFor(tile), boxes[i], scratch));
  }

  // Both rAF and the worker end up here; drawing stays at about 30 fps on any display.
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
