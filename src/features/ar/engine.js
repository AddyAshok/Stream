import { canChangeVideo, isCapable, startVideoEffect } from "../../lib/videoEffect.js";
import { arFilterOf } from "./list.js";

export const canUseAr = canChangeVideo;
/** "low": phones and computers with little power; they do not get the filters that need the whole face mesh. */
export const arTier = () => (isCapable({ phones: true }) ? "full" : "low");
export const isArPossible = (id) => arFilterOf(id)?.mesh !== "needs" || arTier() === "full";

/** An AR filter on my face. set({ id, level }). */
export function startAr(handlers) {
  const worker = new Worker(new URL("./ar.worker.js", import.meta.url), { type: "module" });
  const effect = startVideoEffect({ worker, ...handlers });
  worker.postMessage({ load: document.baseURI });
  const isLow = arTier() === "low";
  return { ...effect, set: ({ id, level }) => worker.postMessage({ filter: { id, level, finder: !isLow && arFilterOf(id).mesh ? "mesh" : "box" } }) };
}
