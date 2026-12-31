import { RECORDING } from "../config.js";
import { FORMATS } from "./recordLayout.js";

/** H.264 for the 16:9 recording. "quality": in "realtime" the encoder leaves out pictures when the computer is busy. */
export function encoderConfig(hardwareAcceleration) {
  const [width, height] = FORMATS["16:9"];
  return { codec: "avc1.640028", width, height, bitrate: RECORDING.videoBitrate["16:9"], framerate: RECORDING.fps, latencyMode: "quality", hardwareAcceleration, avc: { format: "avc" } };
}
