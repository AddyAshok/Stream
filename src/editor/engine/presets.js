/** Export formats. maxSeconds: a warning above this, or separate files when `splits` is set. */
export const FORMATS = {
  youtube: { mode: "youtube", name: "YouTube 16:9", width: 1920, height: 1080, fps: 30, fpsOptions: [30, 60], canUse4K: true, videoBitrate: { 30: 10e6, 60: 15e6 }, bitrate4K: { 30: 40e6, 60: 60e6 } },
  shorts: { mode: "youtube", name: "YouTube Shorts 9:16", width: 1080, height: 1920, fps: 30, fpsOptions: [30, 60], maxSeconds: 60, videoBitrate: { 30: 10e6, 60: 15e6 } },
  reels: { mode: "instagram", name: "Reels 9:16", width: 1080, height: 1920, fps: 30, fpsOptions: [30], maxSeconds: 90, videoBitrate: { 30: 8e6 } },
  feed45: { mode: "instagram", name: "Feed 4:5", width: 1080, height: 1350, fps: 30, fpsOptions: [30], maxSeconds: 90, videoBitrate: { 30: 6e6 } },
  feed11: { mode: "instagram", name: "Feed 1:1", width: 1080, height: 1080, fps: 30, fpsOptions: [30], maxSeconds: 90, videoBitrate: { 30: 5e6 } },
  stories: { mode: "instagram", name: "Stories 9:16", width: 1080, height: 1920, fps: 30, fpsOptions: [30], maxSeconds: 60, splits: true, videoBitrate: { 30: 8e6 } },
};
export const MODES = { youtube: "YouTube", instagram: "Instagram" };
export const AUDIO = { sampleRate: 48000, bitrate: { youtube: 192e3, instagram: 128e3 }, targetLufs: -14, ceilingDb: -1 };

/** Share of the canvas covered by the app's own buttons and text. */
export const SAFE_ZONES = {
  reels: { top: 0.14, bottom: 0.2, right: 0.12, left: 0.04 },
  stories: { top: 0.14, bottom: 0.18, right: 0.04, left: 0.04 },
  shorts: { top: 0.1, bottom: 0.2, right: 0.14, left: 0.04 },
};

export const TRANSITIONS = [["none", "None"], ["fade", "Fade"], ["dissolve", "Dissolve"], ["slideLeft", "Slide left"], ["slideRight", "Slide right"], ["slideUp", "Slide up"], ["zoom", "Zoom"], ["whip", "Whip pan"], ["spin", "Spin"], ["flash", "Flash"], ["glitch", "Glitch"]];
export const TEXT_ANIMATIONS = [["none", "None"], ["fade", "Fade"], ["slideUp", "Slide up"], ["slideLeft", "Slide in"], ["pop", "Pop"], ["bounce", "Bounce"], ["typewriter", "Typewriter"], ["words", "Word by word"], ["blur", "Blur in"]];
export const FONTS = ["Arial", "Arial Black", "Impact", "Georgia", "Times New Roman", "Verdana", "Trebuchet MS", "Courier New", "Segoe UI", "Comic Sans MS"];
export const STICKERS = ["😀", "😂", "😍", "🔥", "👍", "👏", "🎉", "❤️", "⭐", "✅", "❌", "💡", "🚀", "💯", "👀", "🤔", "📌", "🔔", "➡️", "⬇️"];
export const SHAPES = [["rect", "Rectangle"], ["circle", "Circle"], ["line", "Line"], ["arrow", "Arrow"], ["star", "Star"], ["triangle", "Triangle"]];

export const NEUTRAL_COLOR = {
  brightness: 0, contrast: 0, saturation: 0, temperature: 0, tint: 0, vignette: 0,
  curves: { master: [0, 0, 0, 0, 0], red: [0, 0, 0, 0, 0], green: [0, 0, 0, 0, 0], blue: [0, 0, 0, 0, 0] },
  lutId: "", lutMix: 100,
};
/** Built-in looks: ready-made grading settings that can be changed further. */
export const FILTERS = [
  ["None", {}],
  ["Bright", { brightness: 10, contrast: 8, saturation: 8 }],
  ["Warm", { temperature: 28, saturation: 8, contrast: 5 }],
  ["Cool", { temperature: -28, contrast: 6 }],
  ["Cinema", { contrast: 14, saturation: -8, vignette: 35, curves: { blue: [10, 6, 0, -5, -10], red: [-6, -3, 0, 4, 6] } }],
  ["Vivid", { saturation: 35, contrast: 12 }],
  ["Faded", { contrast: -18, saturation: -15, curves: { master: [14, 6, 0, -3, -8] } }],
  ["Black and white", { saturation: -100, contrast: 12 }],
  ["Vintage", { temperature: 18, tint: 8, saturation: -20, vignette: 30, curves: { master: [10, 3, 0, 0, -8] } }],
];

export const CAPTION_STYLES = [
  ["Bold highlight", { font: "Arial Black", size: 0.075, color: "#ffffff", highlight: "#ffe14d", outlineWidth: 14, outlineColor: "#000000", shadow: 0, box: 0, uppercase: true, animIn: "pop" }],
  ["Clean", { font: "Arial", size: 0.045, color: "#ffffff", highlight: "", outlineWidth: 0, shadow: 20, box: 70, boxColor: "#000000", uppercase: false, animIn: "none" }],
  ["Neon", { font: "Trebuchet MS", size: 0.065, color: "#ffffff", highlight: "#4dffd2", outlineWidth: 8, outlineColor: "#0b3b33", shadow: 60, shadowColor: "#2dd4a7", box: 0, uppercase: false, animIn: "fade" }],
  ["Block", { font: "Impact", size: 0.075, color: "#111111", highlight: "#c4002b", outlineWidth: 0, shadow: 0, box: 100, boxColor: "#ffe14d", uppercase: true, animIn: "none" }],
];

/** Boxes as centre x, y and width, height, all as a share of the canvas. */
export const LAYOUTS = [
  ["Full", [{ x: 0.5, y: 0.5, w: 1, h: 1 }]],
  ["Picture in picture", [{ x: 0.5, y: 0.5, w: 1, h: 1 }, { x: 0.81, y: 0.8, w: 0.32, h: 0.32, radius: 12 }]],
  ["Side by side", [{ x: 0.25, y: 0.5, w: 0.5, h: 1 }, { x: 0.75, y: 0.5, w: 0.5, h: 1 }]],
  ["Top and bottom", [{ x: 0.5, y: 0.25, w: 1, h: 0.5 }, { x: 0.5, y: 0.75, w: 1, h: 0.5 }]],
  ["Grid of 4", [{ x: 0.25, y: 0.25, w: 0.5, h: 0.5 }, { x: 0.75, y: 0.25, w: 0.5, h: 0.5 }, { x: 0.25, y: 0.75, w: 0.5, h: 0.5 }, { x: 0.75, y: 0.75, w: 0.5, h: 0.5 }]],
];
