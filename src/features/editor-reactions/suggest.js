import { createId } from "../../lib/utils.js";
import { DEFAULTS, EMOJIS } from "./catalog.js";

const MAX_SUGGESTIONS = 50;
const WORDS = [
  [/\b(ha(ha)+|lol|lmao|funny)\b/i, "😂"], [/\b(congrats|congratulations|hurray)\b/i, "🎉"], [/\b(thanks?|thank you)\b/i, "🙏"],
  [/\b(love|lovely)\b/i, "❤️"], [/\b(wow|omg|amazing)\b/i, "😮"], [/\b(great|awesome|well done|bravo|nice)\b/i, "👏"],
  [/\b(idea)\b/i, "💡"], [/\b(bug)\b/i, "🐛"], [/\b(yes|agree|exactly|correct)\b/i, "👍"],
];
const plain = (text) => text.replaceAll("\uFE0F", "");

/** Chat saved with the project: [{ time: seconds on the timeline, text }]. Nothing in the app writes it yet. */
export const chatOf = (project) => (Array.isArray(project.chat) ? project.chat.filter((m) => m && Number.isFinite(m.time) && m.time >= 0 && typeof m.text === "string") : []);

/** Ideas only: the host accepts or rejects each one. */
export function suggestFrom(chat, length) {
  return chat.filter((m) => m.time < length).flatMap(({ time, text }) => {
    const emoji = Object.keys(EMOJIS).find((e) => plain(text).includes(plain(e))) || WORDS.find(([pattern]) => pattern.test(text))?.[1];
    return emoji ? [{ ...DEFAULTS, id: createId(12), time, emoji, text: text.slice(0, 80) }] : [];
  }).slice(0, MAX_SUGGESTIONS);
}
