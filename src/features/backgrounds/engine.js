import { isHandheld } from "../../lib/device.js";
import { canChangeVideo, isCapable, startVideoEffect } from "../../lib/videoEffect.js";
import { sceneUrl } from "./list.js";

export const canChangeBackground = canChangeVideo;
/** What this device may use at most: "blur" on phones and weak devices, otherwise "scenes". */
export const backgroundLimit = () => (isCapable() ? "scenes" : "blur");

/** The person in front of another background. set("blur" or a scene's id). */
export function startBackground(handlers) {
  const worker = new Worker(new URL("./background.worker.js", import.meta.url), { type: "module" });
  const effect = startVideoEffect({ worker, ...handlers });
  worker.postMessage({ load: document.baseURI, model: isHandheld() ? "selfie_segmenter.tflite" : "selfie_segmenter_landscape.tflite" });
  return { ...effect, set: (id) => worker.postMessage({ scene: id === "blur" ? "blur" : sceneUrl(id) }) };
}
