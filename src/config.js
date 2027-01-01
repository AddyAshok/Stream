// ---- Host login ----
// NOTE: this is only a basic gate, not real security. The password is in the JavaScript
// sent to the browser, so anyone who reads the source can find it.
// Real security needs a login on a server. Do not put an important password here.
export const HOST_PASSWORD = "Real@7777";

// ---- Camera and mic ----
export const MEDIA_CONSTRAINTS = {
  video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
  // Browser noise cancellation, for everyone on laptop and phone.
  audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
};

// Screen share. Audio is included when the browser and the chosen tab/screen offer it.
export const SCREEN_CONSTRAINTS = {
  video: { frameRate: { ideal: 30 } },
  // Plain sound for videos and music; restrictOwnAudio keeps meeting voices out of system audio.
  audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, restrictOwnAudio: true },
  selfBrowserSurface: "exclude",
  systemAudio: "include",
};

// 16:9 recording. false: drawn at full size from everyone's own video, and the room stays usable.
// true: the older way, a capture of this tab, which looks exactly like the room on this screen.
export const RECORD_THIS_TAB = false;
export const CAPTURE_CONSTRAINTS = {
  video: { width: 1920, height: 1080, frameRate: 30 },
  // The voices are already clean; filtering the tab's sound again would make it mono and dull.
  audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  preferCurrentTab: true,
  selfBrowserSurface: "include",
  systemAudio: "include",
};

// Automatic clean-up of the outgoing mic (no setting is shown to users).
export const MIC_PROCESSING = {
  highPassHz: 100,
  compressor: { threshold: -24, ratio: 3 },
};

// ---- Meeting ----
export const MAX_PARTICIPANTS = 6; // including the interviewer

// ---- Call quality ----
// Everyone gets their own copy of the video, so less is sent as more people join. lib/callQuality.js
// picks the level: the best one allowed, and lower while this computer is too busy.
export const CALL_QUALITY = {
  levels: [ // short: the short side of the picture
    { short: 1080, bitrate: 4_500_000 },
    { short: 720, bitrate: 2_500_000 },
    { short: 540, bitrate: 1_400_000 },
    { short: 360, bitrate: 700_000 },
  ],
  hdOthers: 1, // 1080p only with this many other people, and only between strong computers
  halfFrom: 4, // with this many other people or more, always the last level
  halfBitrates: [700_000, 500_000], // for 4 and 5 other people
};
export const SCREEN_BITRATES = [2_500_000, 2_500_000, 2_500_000, 700_000, 500_000]; // index = viewers - 1
export const VIDEO_CODECS = ["VP9", "VP8"]; // in order of preference

// ---- Recording ----
export const RECORDING = {
  fps: 30,
  videoBitrate: { "16:9": 8_000_000, "9:16": 8_000_000 },
  audioBitrate: { "16:9": 192_000, "9:16": 128_000 },
};

// Size of people's frames in the reel, in percent of the full size. The interviewer sets it in the preview.
export const FRAME_SIZE = { min: 50, max: 100, presets: [["Small", 60], ["Medium", 80], ["Max", 100]] };

export const PREVIEW_FPS = 15;

// ---- Connection ----
// Set these in a .env file before "npm run build" (see .env.example). They end up in the page's
// JavaScript, so use TURN credentials that are meant for browsers.
const env = import.meta.env;
export const STUN_SERVERS = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"] }];
export const TURN = {
  urls: (env.VITE_TURN_URLS || "").split(",").map((url) => url.trim()).filter(Boolean),
  username: env.VITE_TURN_USERNAME || "",
  credential: env.VITE_TURN_CREDENTIAL || "",
  credentialsUrl: env.VITE_TURN_CREDENTIALS_URL || "", // answers with a list of ICE servers
};
export const TURN_FETCH_MS = 5000;

/** Own PeerJS server, for example https://peer.example.com/myapp. Empty: the free public one. */
function peerServer(address) {
  if (!address) return {};
  const url = new URL(address);
  const secure = url.protocol === "https:";
  return { host: url.hostname, port: Number(url.port) || (secure ? 443 : 80), path: url.pathname, secure };
}
export const PEER_SERVER = peerServer(env.VITE_PEER_SERVER);

export const JOIN_TIMEOUT_MS = 15000; // longest wait for one attempt to join
export const JOIN_ATTEMPTS = 3; // then the error stays until Retry
// When two participants cannot connect directly, the interviewer's app passes their video on.
export const RELAY_AFTER_MS = 6000;
export const DIRECT_RETRY_MS = 60000; // meanwhile the direct way is tried again this often
// The interviewer's computer encodes each passed-on video again, so more of them means smaller ones.
export const RELAY_VIDEO = [
  { upTo: 2, bitrate: 1_200_000, shrink: 1, fps: 30 },
  { upTo: 6, bitrate: 500_000, shrink: 2, fps: 24 },
  { upTo: Infinity, bitrate: 250_000, shrink: 3, fps: 15 },
];

export const RETRY_MS = 3000; // retry of connections and signaling
export const ANSWER_TIMEOUT_MS = 20000; // no answer for this long: try again
export const NO_REPLY_MS = 8000; // the free PeerJS server sometimes loses a message: call again after this
export const DEAD_CONNECTION_MS = 6000; // network gone for this long: free the seat
export const HOST_GRACE_MS = 60000; // interviewer gone for this long: leave the meeting
export const MAX_CHAT_LENGTH = 2000;
