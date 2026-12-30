import { RECORDING } from "../config.js";
import { FORMATS } from "./recordLayout.js";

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

/**
 * Hidden canvas for one recording format, redrawn at 30 fps by draw(ctx).
 * scale 1 is full size (1080p); smaller values help slow devices.
 */
export function createMeetingCanvas(format, scale, draw) {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = FORMATS[format].map((side) => Math.round(side * scale));
  const ctx = canvas.getContext("2d", { alpha: false });
  let frames = 0;

  // Both rAF and the worker end up here; drawing stays at about 30 fps on any display.
  let lastDraw = 0;
  function drawIfDue() {
    const now = performance.now();
    if (now - lastDraw < 1000 / RECORDING.fps - 4) return;
    lastDraw = now;
    frames += 1;
    draw(ctx);
  }

  let frameId;
  function loop() {
    drawIfDue();
    frameId = requestAnimationFrame(loop);
  }

  loop();
  const stopTicker = startBackgroundTicker(drawIfDue);
  const stream = canvas.captureStream(RECORDING.fps);

  return {
    videoTrack: stream.getVideoTracks()[0],
    frameCount: () => frames,
    stop() {
      cancelAnimationFrame(frameId);
      stopTicker();
      stream.getTracks().forEach((t) => t.stop());
    },
  };
}
