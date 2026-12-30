import { RECORDING } from "../config.js";

const FULL_HD = [1920, 1080];
const HD = [1280, 720];
const TEST_FRAMES = 30; // 1 second ka video
const FAST_ENOUGH_MS = 500; // real-time se 2x tez, taaki call ke liye CPU bache
const GIVE_UP_MS = 1000;

/** 1080p ke 30 frames encode karke time naapta hai, chalu call ke load ke saath. */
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
      bitrate: RECORDING.videoBitrate,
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

/** quality: "1080", "720", or "auto" (1080p when this computer can keep up, otherwise 720p). */
export async function pickRecordingSize(quality) {
  if (quality === "1080") return FULL_HD;
  if (quality === "720") return HD;
  try {
    return (await canEncodeFullHd()) ? FULL_HD : HD;
  } catch {
    return HD; // browser mein VideoEncoder nahi hai
  }
}
