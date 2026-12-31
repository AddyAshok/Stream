import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createId } from "../../lib/utils.js";
import { cleanList, cleanReaction, DEFAULTS, EMOJIS, MAX_REACTIONS } from "./catalog.js";
import { toneOf } from "./tones.js";

const STEPS = 100;

/** Plays the sounds of reactions that the playhead passes. */
function useSounds({ list, time, isPlaying, isOn }) {
  const context = useRef(null);
  const before = useRef(null); // null while paused
  useEffect(() => () => context.current?.close(), []);
  useEffect(() => {
    if (!isPlaying) {
      before.current = null;
      return;
    }
    const from = before.current ?? time - 0.001;
    before.current = time;
    if (!isOn || time < from || time - from > 0.5) return; // jumped
    const due = list.filter((r) => r.sound && r.time > from && r.time <= time);
    if (!due.length) return;
    try {
      context.current ??= new AudioContext();
      const audio = context.current;
      audio.resume().catch(() => {});
      for (const { emoji } of due) {
        const tone = toneOf(emoji, audio.sampleRate);
        const buffer = audio.createBuffer(1, tone.length, audio.sampleRate);
        buffer.copyToChannel(tone, 0);
        const source = audio.createBufferSource();
        source.buffer = buffer;
        source.connect(audio.destination);
        source.start();
      }
    } catch {
      // No sound here: the pictures still show.
    }
  }, [list, time, isPlaying, isOn]);
}

/**
 * The reactions of a project, with their own undo and redo, separate from the clips' history.
 * saved: the extra field for the project file; {} for a project that never had reactions.
 */
export function useReactions({ initial }) {
  const [history, setHistory] = useState(() => ({ past: [], present: cleanList(initial.reactions), future: [], key: "" }));
  const [selectedId, setSelectedId] = useState("");
  const [isOpen, setIsOpen] = useState(false); // the Reactions tab
  const [defaults, setDefaults] = useState({ emoji: Object.keys(EMOJIS)[0], ...DEFAULTS });
  const [hasPreviewSound, setHasPreviewSound] = useState(true);
  const [options, setOptions] = useState({ include: true, sounds: false }); // for the export
  const [message, setMessage] = useState("");
  const list = history.present;
  const latest = useRef(list);
  latest.current = list;

  /** The same key in a row (a drag, a slider) is one undo step. */
  const edit = useCallback((change, key = "") => setHistory((old) => {
    const present = change(old.present);
    if (present === old.present) return old;
    return { past: key && key === old.key ? old.past : [...old.past.slice(-STEPS), old.present], present, future: [], key };
  }), []);

  const open = useCallback((id = "") => {
    setSelectedId(id);
    setIsOpen(true);
  }, []);
  const add = useCallback((reaction) => {
    if (latest.current.length >= MAX_REACTIONS) {
      setMessage(`A project can have ${MAX_REACTIONS} reactions. Remove one to add another.`);
      setIsOpen(true);
      return;
    }
    const made = cleanReaction({ ...reaction, id: createId(12) });
    if (!made) return;
    latest.current = [...latest.current, made]; // two adds before the next render still count
    setMessage("");
    edit((now) => [...now, made].sort((a, b) => a.time - b.time));
    open(made.id);
  }, [edit, open]);
  const patch = useCallback((id, change, key) => edit((now) => now.map((r) => (r.id === id ? cleanReaction({ ...r, ...change }) : r)).sort((a, b) => a.time - b.time), key), [edit]);
  const remove = useCallback((id) => {
    setMessage("");
    edit((now) => now.filter((r) => r.id !== id));
  }, [edit]);
  const undo = useCallback(() => setHistory((h) => (h.past.length ? { past: h.past.slice(0, -1), present: h.past.at(-1), future: [h.present, ...h.future], key: "" } : h)), []);
  const redo = useCallback(() => setHistory((h) => (h.future.length ? { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1), key: "" } : h)), []);

  const saved = useMemo(() => (list.length || initial.reactions ? { reactions: list } : {}), [list, initial]);
  return {
    list, saved, selectedId, selected: list.find((r) => r.id === selectedId), isOpen, open, close: useCallback(() => setIsOpen(false), []),
    defaults, setDefaults, hasPreviewSound, setHasPreviewSound, options, setOptions, message, setMessage,
    add, patch, remove, undo, redo, canUndo: history.past.length > 0, canRedo: history.future.length > 0,
    /** For the export worker. null: not drawn at all. */
    exportArgs: { reactions: options.include && list.length ? list : null, reactionSounds: options.include && options.sounds },
  };
}

/** Keyboard on the track and in the list. Handled keys do not reach the editor's own shortcuts. */
export function reactionKeys(e, reactions, { onRemove } = {}) {
  const low = e.key.toLowerCase();
  let action = null;
  if ((e.ctrlKey || e.metaKey) && low === "z") action = e.shiftKey ? reactions.redo : reactions.undo;
  else if ((e.ctrlKey || e.metaKey) && low === "y") action = reactions.redo;
  else if ((e.key === "Delete" || e.key === "Backspace") && onRemove) action = onRemove;
  if (!action) return false;
  e.preventDefault();
  e.stopPropagation();
  action();
  return true;
}

export { useSounds as useReactionSounds };
