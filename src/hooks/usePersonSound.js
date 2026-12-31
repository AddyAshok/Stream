import { useState } from "react";

const FULL = { volume: 1, isOff: false };

/**
 * How loud I hear each person. Only my own speakers change: others hear them as before.
 * Ids are member ids, plus "screen" for the sound of a shared screen.
 */
export function usePersonSound() {
  const [sounds, setSounds] = useState({}); // id -> { volume: 0..1, isOff }
  const soundOf = (id) => sounds[id] || FULL;
  const change = (id, next) => setSounds((old) => ({ ...old, [id]: { ...(old[id] || FULL), ...next } }));

  return {
    soundOf,
    setVolume: (id, volume) => change(id, volume > 0 ? { volume, isOff: false } : { isOff: true }),
    toggle: (id) => change(id, { isOff: !soundOf(id).isOff }),
  };
}

/** False on iPhones, where only the volume buttons change the volume. Sound on/off works everywhere. */
export const CAN_SET_VOLUME = (() => {
  const video = document.createElement("video");
  video.volume = 0.5;
  return video.volume === 0.5;
})();
