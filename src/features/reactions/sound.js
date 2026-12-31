import { EMOJIS } from "./reactions.js";

const NOTE_SECONDS = 0.09;
const RATE = 24000;
/** The host's specials: [notes, seconds per note]. */
const SPECIAL_SOUNDS = { "special-chime": [[659, 988], 0.24], "special-fanfare": [[523, 659, 784, 1047], 0.14] };
let context = null;
const sounds = new Map(); // emoji -> AudioBuffer

/** All tones of one emoji in one buffer, well under a second long. */
function render(notes, noteSeconds = NOTE_SECONDS) {
  const buffer = context.createBuffer(1, Math.ceil((notes.length + 1) * noteSeconds * RATE), RATE);
  const data = buffer.getChannelData(0);
  notes.forEach((hz, i) => {
    const start = Math.floor(i * noteSeconds * RATE);
    for (let k = 0; k < noteSeconds * 2 * RATE && start + k < data.length; k++) {
      const t = k / RATE;
      const loudness = Math.min(1, t / 0.008) * Math.exp((-t * 28 * NOTE_SECONDS) / noteSeconds) * Math.min(1, (noteSeconds * 2 - t) / 0.02);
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
    for (const [id, [notes, seconds]] of Object.entries(SPECIAL_SOUNDS)) sounds.set(id, render(notes, seconds));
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
