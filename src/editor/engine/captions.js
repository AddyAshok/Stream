import { CAPTION_STYLES } from "./presets.js";
import { createItem, projectLength, timeWords } from "./model.js";
import { STR } from "../../strings.js";

const RATE = 48000;
const WINDOW = 28; // seconds; Whisper listens to at most 30 at a time

const loudness = (data, at) => {
  let sum = 0;
  for (let i = at; i < at + 1600; i++) sum += Math.abs(data[i] || 0);
  return sum;
};

/** Words with times on the timeline. client: the editor worker, which mixes only the speech. */
export async function recogniseSpeech({ client, project, model, language, onProgress, signal }) {
  const worker = new Worker(new URL("./captions.worker.js", import.meta.url), { type: "module" });
  const length = projectLength(project);
  const words = [];
  try {
    for (let from = 0; from < length; ) {
      if (signal.aborted) throw new Error("cancelled");
      const seconds = Math.min(WINDOW, length - from);
      const [left, right] = await client.call("sound", { project, from: Math.round(from * RATE), count: Math.round(seconds * RATE), onlySpeech: true });
      const audio = new Float32Array(Math.floor(left.length / 3)); // 48 kHz to 16 kHz
      for (let i = 0; i < audio.length; i++) for (let k = 0; k < 3; k++) audio[i] += (left[i * 3 + k] + right[i * 3 + k]) / 6;
      // End at the quietest moment of the last seconds, so no word is cut in half.
      let end = audio.length;
      if (from + seconds < length) {
        for (let at = audio.length - 1600, best = Infinity; at > audio.length - 16000 * 6; at -= 800) {
          const level = loudness(audio, at);
          if (level < best) [best, end] = [level, at + 800];
        }
      }
      const part = audio.slice(0, end);
      const isSilent = part.every((v) => Math.abs(v) < 0.004);
      const base = from;
      if (!isSilent) {
        const found = await new Promise((resolve, reject) => {
          const abort = () => reject(new Error("cancelled"));
          signal.addEventListener("abort", abort, { once: true });
          worker.onerror = (e) => reject(new Error(e.message || STR.captions.theSpeechToolCouldNot));
          worker.onmessage = ({ data }) => {
            if ("loading" in data) return onProgress(data.loading, STR.captions.downloadingTheSpeechToolFirst);
            signal.removeEventListener("abort", abort);
            return data.error ? reject(new Error(data.error)) : resolve(data.words);
          };
          onProgress(base / length, STR.captions.listeningToTheSpeech);
          worker.postMessage({ audio: part, model, language });
        });
        words.push(...found.map((w) => ({ text: w.text, from: base + w.from, to: Math.min(length, base + Math.max(w.to, w.from + 0.08)) })));
      }
      from += end / 16000;
      onProgress(Math.min(1, from / length), STR.captions.listeningToTheSpeech);
    }
  } finally {
    worker.terminate();
  }
  return words;
}

export const captionLook = (style) => ({ ...CAPTION_STYLES.find(([name]) => name === style)[1], animOut: "none", animTime: 0.12 });
const captionItem = (style, props) => createItem("text", { ...captionLook(style), isCaption: true, y: 0.74, h: 0.16, ...props });

/** Groups words into short captions: a new one after a pause, the end of a sentence, or enough words. */
export function toCaptions(words, style, perCaption) {
  const groups = [];
  for (const word of words) {
    const last = groups.at(-1);
    const previous = last?.at(-1);
    if (!last || last.length >= perCaption || word.from - previous.to > 0.6 || /[.?!।]$/.test(previous.text)) groups.push([word]);
    else last.push(word);
  }
  return groups.map((group, i) => {
    const start = group[0].from;
    const next = groups[i + 1]?.[0].from ?? Infinity;
    const end = Math.max(start + 0.15, Math.min(next, group.at(-1).to + 0.25));
    return captionItem(style, {
      start, duration: end - start, text: group.map((w) => w.text).join(" "),
      words: group.map((w) => ({ text: w.text, t: w.from - start, d: Math.max(0.05, w.to - w.from) })),
    });
  });
}

const srtTime = (t) => new Date(Math.round(t * 1000)).toISOString().slice(11, 23).replace(".", ",");
export const toSrt = (project) =>
  project.items.filter((i) => i.isCaption).sort((a, b) => a.start - b.start)
    .map((c, i) => `${i + 1}\n${srtTime(c.start)} --> ${srtTime(c.start + c.duration)}\n${c.text}\n`).join("\n");

export function fromSrt(text, style) {
  const time = (value) => value.trim().replace(",", ".").split(":").reduce((sum, part) => sum * 60 + Number(part), 0);
  const items = text.replace(/\r/g, "").split(/\n\n+/).flatMap((block) => {
    const lines = block.split("\n");
    const at = lines.findIndex((line) => line.includes("-->"));
    if (at < 0) return [];
    const [start, end] = lines[at].split("-->").map((v) => time(v.trim().split(" ")[0]));
    const content = lines.slice(at + 1).join(" ").trim();
    return end > start && content ? [captionItem(style, { start, duration: end - start, text: content, words: timeWords(content, end - start) })] : [];
  });
  if (!items.length) throw new Error("No captions were found in this file. Use an .srt or .vtt file.");
  return items;
}
export const newCaption = (style, start) => captionItem(style, { start, duration: 2, text: STR.captions.newCaption, words: timeWords(STR.captions.newCaption, 2) });
