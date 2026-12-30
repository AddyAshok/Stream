// ---- Host login ----
// DHYAN DO: ye sirf ek basic gate hai, asli security nahi. Password browser ko bheji
// gayi JavaScript mein hota hai, isliye koi bhi source dekh kar use nikaal sakta hai.
// Asli security ke liye server par login chahiye. Yahan koi important password mat daalo.
export const HOST_PASSWORD = "Real@7777";

// ---- Camera aur mic ----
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

// Automatic clean-up of the outgoing mic (no setting is shown to users).
export const MIC_PROCESSING = {
  highPassHz: 100,
  compressor: { threshold: -24, ratio: 3 },
};

// ---- Meeting ----
export const MAX_PARTICIPANTS = 6; // interviewer ko milakar

// ---- Call quality ----
// Har participant ko alag video jaata hai, isliye log badhne par har ek ka bitrate kam hota hai.
// Index = doosre logon ki ginti - 1.
export const CALL_VIDEO_BITRATES = [2_500_000, 1_500_000, 1_000_000, 700_000, 500_000];
export const VIDEO_CODECS = ["VP9", "VP8"]; // pasand ke order mein

// ---- Recording ----
export const RECORDING = {
  fps: 30,
  videoBitrate: { "16:9": 6_000_000, "9:16": 8_000_000 },
  audioBitrate: 128_000,
};

export const PREVIEW_FPS = 15;

// ---- Connection ----
// NAT ke peeche wale users ke liye STUN + free public TURN servers.
export const ICE = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    {
      urls: [
        "turn:openrelay.metered.ca:80",
        "turn:openrelay.metered.ca:443",
        "turn:openrelay.metered.ca:443?transport=tcp",
      ],
      username: "openrelayproject",
      credential: "openrelayproject",
    },
  ],
};

export const RETRY_MS = 3000; // connection aur signaling retry
export const ANSWER_TIMEOUT_MS = 20000; // itni der jawab na aaye to dobara try karo
export const DEAD_CONNECTION_MS = 6000; // itni der network gayab rahe to seat khaali karo
export const HOST_GRACE_MS = 60000; // interviewer itni der gayab rahe to meeting chhod do
export const MAX_CHAT_LENGTH = 2000;
