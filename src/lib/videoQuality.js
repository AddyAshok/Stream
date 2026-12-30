import { CALL_VIDEO_BITRATES, HALF_SIZE_FROM, VIDEO_CODECS } from "../config.js";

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
 * Limits the outgoing video by the number of people. Up to 4 people send 720p; with 5 or 6,
 * cameras are sent at half size to save CPU and upload; a shared screen always keeps its full size so text stays readable.
 */
export async function tuneVideo(peerConnection, remoteCount, isScreen) {
  const sender = peerConnection?.getSenders().find((s) => s.track?.kind === "video");
  const params = sender?.getParameters();
  if (!params?.encodings?.length) return;
  const step = Math.min(Math.max(remoteCount, 1), CALL_VIDEO_BITRATES.length) - 1;
  params.encodings[0].maxBitrate = CALL_VIDEO_BITRATES[step];
  params.encodings[0].maxFramerate = 30;
  params.encodings[0].scaleResolutionDownBy = remoteCount >= HALF_SIZE_FROM && !isScreen ? 2 : 1;
  try {
    await sender.setParameters(params);
  } catch (err) {
    console.warn("Could not set video bitrate:", err);
  }
}
