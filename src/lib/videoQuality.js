import { CALL_VIDEO_BITRATE, VIDEO_CODECS } from "../config.js";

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

/** Video sender ka max bitrate badhata hai. Fail ho to call default quality par chalti hai. */
export async function raiseVideoBitrate(peerConnection) {
  const sender = peerConnection?.getSenders().find((s) => s.track?.kind === "video");
  const params = sender?.getParameters();
  if (!params?.encodings?.length) return;
  params.encodings[0].maxBitrate = CALL_VIDEO_BITRATE;
  params.encodings[0].maxFramerate = 30;
  try {
    await sender.setParameters(params);
  } catch (err) {
    console.warn("Video bitrate set nahi hua:", err);
  }
}
