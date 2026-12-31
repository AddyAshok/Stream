import { EMOJIS } from "./reactions.js";

const NOTE_SECONDS = 0.09;
const RATE = 24000;
let context = null;
const sounds = new Map(); // emoji -> AudioBuffer

/** All tones of one emoji in one buffer, well under a second long. */
function render(notes) {
  const buffer = context.createBuffer(1, Math.ceil((notes.length + 1) * NOTE_SECONDS * RATE), RATE);
  const data = buffer.getChannelData(0);
  notes.forEach((hz, i) => {
    const start = Math.floor(i * NOTE_SECONDS * RATE);
    for (let k = 0; k < NOTE_SECONDS * 2 * RATE && start + k < data.length; k++) {
      const t = k / RATE;
      const loudness = Math.min(1, t / 0.008) * Math.exp(-t * 28) * Math.min(1, (NOTE_SECONDS * 2 - t) / 0.02);
      data[start + k] += loudness * (Math.sin(2 * Math.PI * hz * t) + 0.2 * Math.sin(6 * Math.PI * hz * t));
    }
  });
  return buffer;
}

/** Makes every sound once, when the room opens. */
export function loadSounds() {
  if (context) return;
  try {
    context = new AudioContext();
    for (const [emoji, { notes }] of Object.entries(EMOJIS)) sounds.set(emoji, render(notes));
  } catch {
    // No Web Audio: reactions stay silent.
  }
}

/** Browsers only allow sound after a tap, so this is called from taps. */
export function unlockSound() {
  if (context && context.state !== "running") context.resume().catch(() => {});
}

/** Quiet enough not to cover voices. */
export function playSound(emoji, volume) {
  if (context?.state !== "running" || !volume || !sounds.has(emoji)) return;
  const gain = context.createGain();
  gain.gain.value = 0.12 * volume;
  const source = context.createBufferSource();
  source.buffer = sounds.get(emoji);
  source.connect(gain).connect(context.destination);
  source.onended = () => gain.disconnect();
  source.start();
}

/** For other short sounds: the same context, or null while the browser allows no sound yet. */
export const openSound = () => (context?.state === "running" ? context : null);
