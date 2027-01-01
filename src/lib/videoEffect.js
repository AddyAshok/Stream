import { deviceType, isHandheld } from "./device.js";

const cores = () => navigator.hardwareConcurrency || 2;
const memory = () => navigator.deviceMemory ?? 8; // not told by every browser

/** Chrome and Edge. They also go on while the tab is hidden. */
export const canChangeVideo = () => Boolean(window.MediaStreamTrackProcessor && window.MediaStreamTrackGenerator && window.OffscreenCanvas);

/** Phones only when asked for; tablets need more threads than computers. */
export const isCapable = ({ phones = false } = {}) => (phones || deviceType() !== "mobile") && cores() >= (isHandheld() ? 8 : 4) && memory() >= 4;

/**
 * A video track made from the camera on this device, by a worker that uses videoLoop.js.
 * onPainted: the first picture is ready. onStop("slow" or "failed", details).
 */
export function startVideoEffect({ worker, onPainted, onStop }) {
  const track = new MediaStreamTrackGenerator({ kind: "video" });
  let isClosed = false;
  worker.onmessage = ({ data }) => {
    if (isClosed) return;
    if (data.painted) onPainted();
    else if (data.slow) onStop("slow", data.slow);
    else if (data.failed) onStop("failed", data.failed);
  };
  worker.onerror = (e) => !isClosed && onStop("failed", e.message);
  worker.postMessage({ output: track.writable }, [track.writable]);
  return {
    track,
    /** null while the camera is off. */
    setSource(source) {
      if (!source) return worker.postMessage({ input: null });
      const input = new MediaStreamTrackProcessor({ track: source, maxBufferSize: 1 }).readable;
      worker.postMessage({ input, maxFps: isHandheld() ? 20 : 30 }, [input]);
    },
    /** Ends the worker, and with it the model, the pictures and the canvases. */
    close() {
      isClosed = true;
      worker.terminate();
      track.stop();
    },
  };
}
