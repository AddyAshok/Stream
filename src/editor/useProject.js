import { useCallback, useEffect, useRef, useState } from "react";
import { saveProject } from "./engine/db.js";
import { STR } from "../strings.js";

const STEPS = 100;
const SAVE_AFTER = 2000;

/** The project with undo, redo and autosave. */
export function useProject(initial, onError) {
  const [history, setHistory] = useState({ past: [], present: initial, future: [], key: "" });
  const [saveState, setSaveState] = useState("saved");
  const project = history.present;
  const saved = useRef(initial);
  const latest = useRef(project);
  latest.current = project;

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
    if (now === saved.current) return;
    setSaveState("saving");
    try {
      await saveProject(now);
      saved.current = now;
      setSaveState(latest.current === now ? "saved" : "unsaved");
    } catch (err) {
      setSaveState("failed");
      onError(STR.useProject.theProjectCouldNotBe(err.message));
    }
  }, [onError]);

  useEffect(() => {
    if (project === saved.current) return;
    setSaveState("unsaved");
    const id = setTimeout(save, SAVE_AFTER);
    return () => clearTimeout(id);
  }, [project, save]);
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
