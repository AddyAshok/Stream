import { EMOJIS } from "./catalog.js";

const NOTE_SECONDS = 0.09;
const LEVEL = 0.12; // quiet enough not to cover voices
const made = new Map();

/** The short sound of an emoji as samples, well under a second. Made once for each emoji. */
export function toneOf(emoji, rate) {
  const key = `${emoji}${rate}`;
  if (made.has(key)) return made.get(key);
  const { notes } = EMOJIS[emoji];
  const data = new Float32Array(Math.ceil((notes.length + 1) * NOTE_SECONDS * rate));
  notes.forEach((hz, i) => {
    const start = Math.floor(i * NOTE_SECONDS * rate);
    for (let k = 0; k < NOTE_SECONDS * 2 * rate && start + k < data.length; k++) {
      const t = k / rate;
      const loudness = Math.min(1, t / 0.008) * Math.exp(-t * 28) * Math.min(1, (NOTE_SECONDS * 2 - t) / 0.02);
      data[start + k] += LEVEL * loudness * (Math.sin(2 * Math.PI * hz * t) + 0.2 * Math.sin(6 * Math.PI * hz * t));
    }
  });
  made.set(key, data);
  return data;
}

/**
 * Export: adds the sounds to a piece of the mix, [left, right], that begins at sample `from`.
 * gain: what the export multiplies the mix with afterwards, so a quiet video does not make them loud.
 */
export function mixReactionSounds([left, right], list, from, rate, gain) {
  for (const { emoji, time, sound } of list) {
    if (!sound) continue;
    const at = Math.round(time * rate) - from;
    if (at >= left.length || at < -rate) continue;
    const tone = toneOf(emoji, rate);
    for (let i = Math.max(0, -at); i < tone.length && at + i < left.length; i++) {
      left[at + i] += tone[i] / gain;
      right[at + i] += tone[i] / gain;
    }
  }
}
