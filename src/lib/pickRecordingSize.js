import { RECORDING } from "../config.js";

const FULL_HD = [1920, 1080];
const TEST_FRAMES = 30; // 1 second of video
const FAST_ENOUGH_MS = 500; // 2x faster than real time, which leaves CPU for the call
const GIVE_UP_MS = 1000;

/** Measures how long encoding 30 frames of 1080p takes, with the load of the running call. */
async function canEncodeFullHd() {
  const [width, height] = FULL_HD;
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext("2d", { alpha: false });
  const encoder = new VideoEncoder({ output() {}, error() {} });
  try {
    encoder.configure({
      codec: "vp09.00.40.08",
      width,
      height,
      bitrate: RECORDING.videoBitrate["16:9"],
      framerate: RECORDING.fps,
      latencyMode: "realtime",
    });
    const startedAt = performance.now();
    for (let i = 0; i < TEST_FRAMES; i++) {
      ctx.fillStyle = `hsl(${i * 12} 60% 40%)`;
      ctx.fillRect((i * 40) % width, 0, width / 2, height);
      const frame = new VideoFrame(canvas, { timestamp: (i * 1e6) / RECORDING.fps });
      encoder.encode(frame);
      frame.close();
    }
    const timeout = new Promise((resolve) => setTimeout(resolve, GIVE_UP_MS));
    await Promise.race([encoder.flush(), timeout]);
    return performance.now() - startedAt < FAST_ENOUGH_MS;
  } finally {
    if (encoder.state !== "closed") encoder.close();
  }
}

/**
 * Canvas scale for a quality setting: 1 is 1080p, 2/3 is 720p.
 * "auto" gives 1080p when this computer can keep up.
 */
export async function pickRecordingScale(quality) {
  if (quality === "1080") return 1;
  if (quality === "720") return 2 / 3;
  try {
    return (await canEncodeFullHd()) ? 1 : 2 / 3;
  } catch {
    return 2 / 3; // no VideoEncoder in this browser
  }
}
