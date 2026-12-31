/** Emoji -> [name, its own short sound]. A sound is notes in Hz, played one after another. */
const LIST = {
  "👍": ["Thumbs up", [523, 784]],
  "❤️": ["Heart", [440, 554, 659]],
  "😂": ["Laughing", [784, 659, 784, 659]],
  "😮": ["Surprised", [392, 880]],
  "👏": ["Nice", [1047, 1047, 1047]],
  "🎉": ["Party", [523, 659, 784, 1047]],
  "🔥": ["Hot fix", [330, 440, 587]],
  "🙏": ["Thank you", [659, 494]],
  // Coding
  "🐛": ["Bug", [311, 294, 311, 294]],
  "🚀": ["Deployed", [262, 392, 587, 880]],
  "✅": ["Tests passed", [659, 988]],
  "❌": ["Build failed", [311, 208]],
  "☕": ["Coffee break", [349, 440, 349]],
  "🧠": ["Clever", [494, 622, 740, 988]],
  "🔀": ["Merged", [392, 523, 392, 659]],
  "🔒": ["Secure", [880, 440]],
  "🌿": ["New branch", [440, 523, 698]],
  "⚡": ["Fast build", [1175, 1568]],
  "🗄️": ["Database", [262, 262, 330]],
  "☁️": ["Cloud deploy", [587, 740, 880]],
  "🛸": ["Shipped", [988, 740, 988, 1319]],
  "🖥️": ["Terminal", [880, 880]],
  "🐍": ["Python", [277, 330, 277, 247]],
  "🟨": ["JavaScript", [698, 880, 698]],
  "🪲": ["Bug fixed", [294, 440, 880]],
  "📚": ["Stack overflow", [523, 494, 440, 392]],
  "👀": ["Code review", [587, 392, 587]],
  // AI
  "🤖": ["AI generated", [220, 440, 220, 440]],
  "✨": ["AI magic", [1047, 1319, 1568, 2093]],
  "🧩": ["Prompt works", [523, 587, 784]],
  "💬": ["Good prompt", [784, 1047]],
  "🪙": ["Token cost", [988, 1319]],
  "👻": ["Hallucination", [622, 587, 554, 523]],
};
export const EMOJIS = Object.fromEntries(Object.entries(LIST).map(([emoji, [label, notes]]) => [emoji, { label, notes }]));

/** Messages come from other people's apps, so only known emojis are accepted. */
export const isReaction = (emoji) => typeof emoji === "string" && Object.hasOwn(EMOJIS, emoji);

/** What an emoji looks like as a chat message. */
export const chatText = (emoji) => `${emoji} ${EMOJIS[emoji].label}`;

const plain = (text) => String(text ?? "").replaceAll("\uFE0F", "").trim();
const CHAT_FORMS = new Set(Object.keys(EMOJIS).flatMap((emoji) => [plain(emoji), plain(chatText(emoji))]));
/** True for a chat message that is only one of our emojis, clicked or typed. */
export const isEmojiMessage = (text) => CHAT_FORMS.has(plain(text));

export const MIN_GAP_MS = 300; // one reaction per person, in both modes

// The call session reports reactions here; ChatModes.jsx shows them.
const listeners = new Set();
export const showReaction = ({ emoji, name }) => isReaction(emoji) && listeners.forEach((fn) => fn({ emoji, name: String(name || "") }));
export function onReaction(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
