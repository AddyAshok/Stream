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

export const RETRY_MS = 3000; // peer-unavailable / unavailable-id / signaling retry
export const ANSWER_TIMEOUT_MS = 20000; // itni der jawab na aaye to dobara call karo
export const MAX_CHAT_LENGTH = 2000;
