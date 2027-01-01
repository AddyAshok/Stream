import { SCREEN_BITRATES, VIDEO_CODECS } from "../config.js";

/**
 * Puts VP9/VP8 first in the m=video line of the SDP. The other codecs stay as a
 * fallback. PeerJS makes the offer and answer itself, so its sdpTransform option
 * is used instead of setCodecPreferences.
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

/** Limits a shared screen by the number of viewers. It always keeps its full size, so text stays readable. Cameras: callQuality.js. */
export async function tuneScreen(peerConnection, viewers) {
  const sender = peerConnection?.getSenders().find((s) => s.track?.kind === "video");
  const params = sender?.getParameters();
  if (!params?.encodings?.length) return;
  const step = Math.min(Math.max(viewers, 1), SCREEN_BITRATES.length) - 1;
  params.encodings[0].maxBitrate = SCREEN_BITRATES[step];
  params.encodings[0].maxFramerate = 30;
  params.encodings[0].scaleResolutionDownBy = 1;
  try {
    await sender.setParameters(params);
  } catch (err) {
    console.warn("Could not set video bitrate:", err);
  }
}
