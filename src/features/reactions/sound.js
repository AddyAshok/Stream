import { EMOJIS } from "./reactions.js";

const NOTE_SECONDS = 0.09;
let context = null;

/** Browsers only allow sound after a tap, so this is called from the first ones. */
export function unlockSound() {
  try {
    context ??= new AudioContext();
    if (context.state !== "running") context.resume().catch(() => {});
  } catch {
    // No Web Audio: reactions stay silent.
  }
}

/** Plays the emoji's own short sound, quietly enough not to cover voices. */
export function playSound(emoji, volume) {
  if (context?.state !== "running" || !volume) return;
  const gain = context.createGain();
  gain.gain.value = 0.12 * volume;
  gain.connect(context.destination);
  EMOJIS[emoji].notes.forEach((hz, i, all) => {
    const at = context.currentTime + i * NOTE_SECONDS;
    const note = context.createOscillator();
    const fade = context.createGain();
    note.type = "triangle";
    note.frequency.value = hz;
    fade.gain.setValueAtTime(0, at);
    fade.gain.linearRampToValueAtTime(1, at + 0.01);
    fade.gain.exponentialRampToValueAtTime(0.001, at + NOTE_SECONDS * 2);
    note.connect(fade).connect(gain);
    note.start(at);
    note.stop(at + NOTE_SECONDS * 2);
    if (i === all.length - 1) note.onended = () => gain.disconnect();
  });
}
