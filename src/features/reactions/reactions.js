/** Emoji -> its own short sound: notes in Hz, played one after another. */
export const EMOJIS = {
  "👍": { label: "Thumbs up", notes: [523, 784] },
  "❤️": { label: "Heart", notes: [440, 554, 659] },
  "😂": { label: "Laughing", notes: [784, 659, 784, 659] },
  "😮": { label: "Surprised", notes: [392, 880] },
  "👏": { label: "Clapping", notes: [1047, 1047, 1047] },
  "🎉": { label: "Party", notes: [523, 659, 784, 1047] },
  "🔥": { label: "Fire", notes: [330, 440, 587] },
  "🙏": { label: "Thank you", notes: [659, 494] },
};

/** Messages come from other people's apps, so only known emojis are accepted. */
export const isReaction = (emoji) => typeof emoji === "string" && Object.hasOwn(EMOJIS, emoji);

/** The host passes on at most this many a second from one person. */
export const MIN_GAP_MS = 120;

// The call session reports reactions here; ChatModes.jsx shows them.
const listeners = new Set();
export const showReaction = ({ emoji, name }) => isReaction(emoji) && listeners.forEach((fn) => fn({ emoji, name: String(name || "") }));
export function onReaction(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
