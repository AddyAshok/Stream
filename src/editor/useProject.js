import { useCallback, useEffect, useRef, useState } from "react";
import { saveProject } from "./engine/db.js";
import { STR } from "../strings.js";

const STEPS = 100;
const SAVE_AFTER = 2000;

/**
 * The project with undo, redo and autosave.
 * extra: fields that are saved with the project but have their own history (see features/editor-reactions).
 */
export function useProject(initial, onError, extra) {
  const [history, setHistory] = useState({ past: [], present: initial, future: [], key: "" });
  const [saveState, setSaveState] = useState("saved");
  const project = history.present;
  const saved = useRef({ project: initial, extra });
  const latest = useRef({ project, extra });
  if (latest.current.project !== project || latest.current.extra !== extra) latest.current = { project, extra };
  const isSaved = (now) => now.project === saved.current.project && now.extra === saved.current.extra;

  /** change(project) returns the new project. The same key in a row (a drag, a slider) is one undo step. */
  const edit = useCallback((change, key = "") => {
    setHistory((old) => {
      const present = change(old.present);
      if (present === old.present) return old;
      const joins = key && key === old.key;
      return { past: joins ? old.past : [...old.past.slice(-STEPS), old.present], present, future: [], key };
    });
  }, []);
  const undo = useCallback(() => setHistory((h) => (h.past.length ? { past: h.past.slice(0, -1), present: h.past.at(-1), future: [h.present, ...h.future], key: "" } : h)), []);
  const redo = useCallback(() => setHistory((h) => (h.future.length ? { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1), key: "" } : h)), []);

  const save = useCallback(async () => {
    const now = latest.current;
    if (isSaved(now)) return;
    setSaveState("saving");
    try {
      await saveProject({ ...now.project, ...now.extra });
      saved.current = now;
      setSaveState(latest.current === now ? "saved" : "unsaved");
    } catch (err) {
      setSaveState("failed");
      onError(STR.useProject.theProjectCouldNotBe(err.message));
    }
  }, [onError]);

  useEffect(() => {
    if (isSaved({ project, extra })) return;
    setSaveState("unsaved");
    const id = setTimeout(save, SAVE_AFTER);
    return () => clearTimeout(id);
  }, [project, extra, save]);
  useEffect(() => {
    const leave = () => document.visibilityState === "hidden" && save();
    document.addEventListener("visibilitychange", leave);
    return () => {
      document.removeEventListener("visibilitychange", leave);
      save();
    };
  }, [save]);

  return { project, edit, undo, redo, save, saveState, canUndo: history.past.length > 0, canRedo: history.future.length > 0 };
}
