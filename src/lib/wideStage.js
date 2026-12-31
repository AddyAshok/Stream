import { RECORDING } from "../config.js";
import { encoderConfig } from "./wideEncoder.js";

const CAN_USE_WORKER = Boolean(window.MediaStreamTrackProcessor && window.MediaStreamTrackGenerator);
const loadLibrary = () => import("mediabunny");
const READY_MS = 2000; // longest wait for everyone's first picture

/** The browser's first answer about its encoder takes seconds. Asked early, recording starts sooner. */
export function prepareWideStage() {
  if (!CAN_USE_WORKER || !window.VideoEncoder) return;
  loadLibrary().catch(() => {});
  VideoEncoder.isConfigSupported(encoderConfig("prefer-hardware")).catch(() => {});
}

/** A tile without its streams, so it can go to the worker. */
const plain = ({ stream, audioTrack, ...tile }) => ({ ...tile, stream: Boolean(stream) });

/**
 * The picture of the 16:9 recording: 1920x1080 at 30 pictures a second, drawn in a worker from
 * everyone's own video at its full size. It does not depend on this screen, and goes on in a hidden tab.
 * People hidden from the video keep sending pictures here, so they can come back without a gap.
 * The pictures come out encoded for wideRecorder.js (isEncoded). Where the browser cannot encode them,
 * they come as a videoTrack for MediaRecorder.
 * scene: { people, screens, shown, options, badge, chat }. Returns null where the browser cannot do it.
 */
export function createWideStage(firstScene) {
  if (!CAN_USE_WORKER) return null;
  const worker = new Worker(new URL("./wideStage.worker.js", import.meta.url), { type: "module" });
  let library = null;
  let videoTrack = null; // only without the encoder
  let writer = null;
  let onPacket = null;
  let onFail = null;
  let answerOpened = null;
  let answerFinished = null;
  const readers = new Map(); // tile id -> { track, reader }
  const seen = new Set(); // tiles whose first picture has come
  let lastScene = "";
  let lastBadge = null;
  let drawn = 0;
  let isStopped = false;
  let checkReady = () => {};

  worker.onmessage = async ({ data }) => {
    if ("opened" in data) return answerOpened(data.opened);
    if (data.finished) return answerFinished?.();
    if (data.failed) {
      answerFinished?.();
      return onFail?.(new Error(data.failed));
    }
    drawn++;
    if (data.packet) return onPacket?.(data.packet, data.meta);
    const { frame } = data;
    try {
      await writer.write(frame);
    } catch {
      frame.close(); // the recording has just been stopped
    }
    worker.postMessage({ done: true });
  };

  async function pump(id, reader) {
    for (;;) {
      const { value: frame, done } = await reader.read();
      if (done) return;
      if (readers.get(id)?.reader !== reader) {
        frame.close();
        return;
      }
      worker.postMessage({ id, frame }, [frame]);
      if (!seen.has(id)) {
        seen.add(id);
        checkReady();
      }
    }
  }
  function release(id) {
    readers.get(id)?.reader.cancel().catch(() => {});
    readers.delete(id);
  }

  function update({ people, screens, shown, options, badge, chat }) {
    if (isStopped) return;
    const tiles = [...people, ...screens];
    for (const id of readers.keys()) if (!tiles.some((t) => t.id === id)) release(id);
    for (const tile of tiles) {
      const track = tile.stream?.getVideoTracks()[0];
      if (readers.get(tile.id)?.track === track) continue;
      release(tile.id);
      if (!track || track.readyState === "ended") continue;
      const reader = new MediaStreamTrackProcessor({ track }).readable.getReader();
      readers.set(tile.id, { track, reader });
      pump(tile.id, reader).catch(() => {});
    }
    if (badge?.canvas !== lastBadge) {
      lastBadge = badge?.canvas || null;
      const canvas = lastBadge;
      if (!canvas) worker.postMessage({ badgePicture: null });
      else createImageBitmap(canvas).then((picture) => (canvas === lastBadge ? worker.postMessage({ badgePicture: picture }, [picture]) : picture.close()));
    }
    const { canvas: _, url: __, logo: ___, ...badgeLook } = badge || {};
    const scene = { people: people.map(plain), screens: screens.map(plain), shown, options, badge: badge ? badgeLook : null, chat: chat?.slice(-5) || null };
    const text = JSON.stringify(scene);
    if (text === lastScene) return; // only real changes reach the drawing
    lastScene = text;
    worker.postMessage({ scene });
  }
  update(firstScene);

  const wanted = [...firstScene.people.filter((t) => t.videoOn), ...firstScene.screens].filter((t) => readers.has(t.id)).map((t) => t.id);
  const firstPictures = new Promise((resolve) => {
    checkReady = () => wanted.every((id) => seen.has(id)) && resolve();
    checkReady();
    setTimeout(resolve, READY_MS);
  });

  /** Warms the encoder up, so the recording begins without a hole. Without one, opens a video track. */
  async function open() {
    await firstPictures;
    let audioCodec = null;
    try {
      library = await loadLibrary();
      audioCodec = await library.getFirstEncodableAudioCodec(["aac", "opus"], { bitrate: RECORDING.audioBitrate["16:9"] });
    } catch (err) {
      console.warn("The 16:9 recording uses MediaRecorder:", err);
    }
    const opened = new Promise((resolve) => (answerOpened = resolve));
    worker.postMessage({ start: true, canEncode: Boolean(audioCodec) });
    const isEncoded = await opened;
    if (!isEncoded) {
      videoTrack = new MediaStreamTrackGenerator({ kind: "video" });
      writer = videoTrack.writable.getWriter();
      worker.postMessage({ sendFrames: true });
    }
    return { isEncoded, videoTrack, library, audioCodec };
  }

  return {
    ready: open(),
    update,
    frameCount: () => drawn,
    /** Encoded pictures go to onPacket(packet, meta) from now on. */
    record(toPacket, toFail) {
      onPacket = toPacket;
      onFail = toFail;
      worker.postMessage({ record: true });
    },
    /** Ends the drawing; resolves when the last picture has been delivered. */
    finish: () =>
      new Promise((resolve) => {
        answerFinished = resolve;
        worker.postMessage({ finish: true });
        setTimeout(resolve, 5000);
      }),
    stop() {
      isStopped = true;
      worker.terminate();
      [...readers.keys()].forEach(release);
      writer?.close().catch(() => {});
      videoTrack?.stop();
    },
  };
}
