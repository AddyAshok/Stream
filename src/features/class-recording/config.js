import { STR } from "./strings.js";

/** Feature flag. On by default; build with VITE_CLASS_RECORDING=off to remove the button. */
export const CLASS_RECORDING_ON = import.meta.env.VITE_CLASS_RECORDING !== "off";

export const WIDTH = 1920;
export const HEIGHT = 1080;
export const FPS = 30;
export const MOTION_FPS = 60;
/** From best to lightest. A slow computer records a lower one smoothly instead of freezing. */
export const LEVELS = [{ height: 1080, fps: 60 }, { height: 1080, fps: 30 }, { height: 720, fps: 30 }];
export const VIDEO_BITS = 10_000_000;
export const AUDIO_BITS = 192_000;
export const SAMPLE_RATE = 48000;

export const SCREEN_REQUEST = (fps) => ({
  video: { width: { ideal: WIDTH, max: WIDTH }, height: { ideal: HEIGHT, max: HEIGHT }, frameRate: { ideal: fps, max: MOTION_FPS } },
  // The sound of a shared tab, unchanged. Browsers rarely offer it for a window or the full screen.
  audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, suppressLocalAudioPlayback: false },
  systemAudio: "include",
  selfBrowserSurface: "exclude", // recording this page would repeat it inside itself
  surfaceSwitching: "include",
});
/** Tried in this order. 1080p matters more than 60 fps, so the browser keeps 1080p when it cannot have both. */
export const CAMERA_REQUESTS = [
  { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 60 } },
  { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
];
export const MIC_REQUEST = (isClean) => ({
  echoCancellation: true,
  noiseSuppression: isClean,
  autoGainControl: true,
  sampleRate: { ideal: SAMPLE_RATE },
  channelCount: { ideal: 2 },
});

/** Side of a 1:1 camera picture in pixels of the 1920x1080 video. Other ratios get the same area. */
export const SIZES = { small: 230, medium: 330, large: 460 };
/** radius: percent of the short side. ratio: what the preset starts with; the host can change it afterwards. */
export const SHAPES = {
  circle: { name: STR.circle, radius: 50, ratio: "1:1" },
  rounded: { name: STR.roundedSquare, radius: 12, ratio: "1:1" },
  square: { name: STR.square, radius: 0, ratio: "1:1" },
  rectangle: { name: STR.roundedRectangle, radius: 18, ratio: "4:3" },
  pill: { name: STR.pill, radius: 50, ratio: "16:9" },
};
export const RATIOS = { "16:9": 16 / 9, "4:3": 4 / 3, "1:1": 1, "9:16": 9 / 16 };
export const BORDER = 2;
export const BORDER_TURN_MS = 8000;
/** The last color runs into the first, so the ring has no seam. */
export const PALETTES = {
  gold: { name: STR.gold, colors: ["#b8892b", "#fffff0", "#f7e7ce", "#d4af37"] },
  silver: { name: STR.silver, colors: ["#8e9aa6", "#ffffff", "#cfd8dc", "#a9b4be"] },
  rose: { name: STR.rose, colors: ["#b76e79", "#fff1ee", "#f4c2c2", "#d98c95"] },
  ocean: { name: STR.ocean, colors: ["#1769aa", "#e0f7ff", "#5cc8f2", "#2a8fd0"] },
  emerald: { name: STR.emerald, colors: ["#0f8a5f", "#eafff5", "#6fe0b0", "#1fb57c"] },
};
export const CORNERS = { "top-left": STR.topLeft, "top-right": STR.topRight, "bottom-left": STR.bottomLeft, "bottom-right": STR.bottomRight };

/** VP9 first: sharper text, and in tests it also kept up better than VP8 on a busy computer. */
const TYPES = {
  webm: ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"],
  mp4: ["video/mp4;codecs=avc1.64002A,mp4a.40.2", "video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1.64002A,opus", "video/mp4;codecs=avc1.640028,opus"],
};
/** The best type this browser can record as "webm" or "mp4", or "". */
export const recordingType = (format) => TYPES[format].find((type) => window.MediaRecorder?.isTypeSupported(type)) || "";
export const canShare = () => Boolean(navigator.mediaDevices?.getDisplayMedia) && !/Android/i.test(navigator.userAgent);
