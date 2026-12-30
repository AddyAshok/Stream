import { CALL_VIDEO_BITRATES, VIDEO_CODECS } from "../config.js";

/**
 * SDP ki m=video line mein VP9/VP8 ko sabse aage laata hai. Baaki codecs fallback
 * ke liye bane rehte hain. PeerJS offer/answer khud banata hai, isliye
 * setCodecPreferences ki jagah uska sdpTransform option use hota hai.
 */
export function preferVideoCodecs(sdp) {
  const payloads = VIDEO_CODECS.flatMap((codec) =>
    [...sdp.matchAll(new RegExp(`^a=rtpmap:(\\d+) ${codec}/90000`, "gim"))].map((m) => m[1]),
  );
  return sdp.replace(/^(m=video \d+ \S+ )([\d ]+)/gm, (_, head, list) => {
    const all = list.trim().split(" ");
    const first = payloads.filter((p) => all.includes(p));
    return head + [...first, ...all.filter((p) => !first.includes(p))].join(" ");
  });
}

/**
 * Video sender ki limit participants ki ginti se set karta hai. 4+ log hone par camera
 * aadhe size mein jaata hai (CPU bachane ko); screen share poore size mein, taaki text padha jaye.
 */
export async function tuneVideo(peerConnection, remoteCount, isScreen) {
  const sender = peerConnection?.getSenders().find((s) => s.track?.kind === "video");
  const params = sender?.getParameters();
  if (!params?.encodings?.length) return;
  const step = Math.min(Math.max(remoteCount, 1), CALL_VIDEO_BITRATES.length) - 1;
  params.encodings[0].maxBitrate = CALL_VIDEO_BITRATES[step];
  params.encodings[0].maxFramerate = isScreen ? 15 : 30;
  params.encodings[0].scaleResolutionDownBy = remoteCount >= 3 && !isScreen ? 2 : 1;
  try {
    await sender.setParameters(params);
  } catch (err) {
    console.warn("Could not set video bitrate:", err);
  }
}
