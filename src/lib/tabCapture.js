import { CAPTURE_CONSTRAINTS } from "../config.js";

const SETTLE_MS = 600; // the browser's "sharing this tab" bar appears and resizes the page
const FRAME_TIMEOUT_MS = 2000;
const STEADY_MS = 1200;
const STEADY_TIMEOUT_MS = 5000;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Thrown when the host picked something other than the room's own tab. */
export class WrongTabError extends Error {}

/** Resolves true once the track delivers a picture. */
async function hasFrames(track) {
  const video = document.createElement("video");
  video.muted = true;
  video.srcObject = new MediaStream([track]);
  const frame = new Promise((resolve) => {
    video.onloadeddata = () => resolve(true);
  });
  video.play().catch(() => {});
  const result = await Promise.race([frame, wait(FRAME_TIMEOUT_MS)]);
  video.srcObject = null;
  return result === true;
}

/**
 * Chrome starts with a smaller picture and raises it to full size a moment later. A file must
 * not change size, so wait until the size has stayed the same for a while.
 */
async function waitForSteadySize(track) {
  const giveUpAt = performance.now() + STEADY_TIMEOUT_MS;
  let size = "";
  let since = performance.now();
  const video = document.createElement("video");
  video.muted = true;
  video.srcObject = new MediaStream([track]);
  video.play().catch(() => {});
  while (performance.now() < giveUpAt && performance.now() - since < STEADY_MS) {
    await wait(100);
    const current = `${video.videoWidth}x${video.videoHeight}`;
    if (current !== size) since = performance.now();
    size = current;
  }
  video.srcObject = null;
}

/**
 * Limits the capture to one element. Returns true when nothing lying over the element
 * (toolbar, warnings) can get into the recording, which needs Chrome or Edge 132+.
 */
async function limitTo(track, element) {
  let refused = 0;
  if (track.restrictTo) {
    try {
      await track.restrictTo(await window.RestrictionTarget.fromElement(element));
      if (await hasFrames(track)) return true;
      await track.restrictTo(null);
    } catch {
      refused += 1;
    }
  }
  if (track.cropTo) {
    try {
      await track.cropTo(await window.CropTarget.fromElement(element));
      if (await hasFrames(track)) return false;
      await track.cropTo(null);
    } catch {
      refused += 1;
    }
  }
  // Both calls are refused only when the captured tab is not this one.
  if (refused === 2) throw new WrongTabError();
  return false;
}

/**
 * Captures this tab, limited to the videos. Must be called straight from a click.
 * audioTrack is missing when the host left "Share tab audio" off.
 */
export async function captureRoom(element) {
  const stream = await navigator.mediaDevices.getDisplayMedia(CAPTURE_CONSTRAINTS);
  const stop = () => stream.getTracks().forEach((t) => t.stop());
  try {
    const [videoTrack] = stream.getVideoTracks();
    // Browsers that can limit a capture to an element can also offer this tab, so insist on it.
    if (window.CropTarget && videoTrack.getSettings().displaySurface !== "browser") throw new WrongTabError();
    await wait(SETTLE_MS);
    const isClean = await limitTo(videoTrack, element);
    await waitForSteadySize(videoTrack);
    return { videoTrack, audioTrack: stream.getAudioTracks()[0], isClean, stop };
  } catch (err) {
    stop();
    throw err;
  }
}
