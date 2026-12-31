import { useState } from "react";
import { downloadBlob, readStore, writeStore } from "../lib/utils.js";
import { STR } from "../strings.js";

/** The interviewer's private notes; saved only in this browser's localStorage. */
export default function NotesPanel({ roomId }) {
  const key = `notes-${roomId}`;
  const [notes, setNotes] = useState(() => readStore(key));
  const [saved, setSaved] = useState(true);

  function handleChange(e) {
    setNotes(e.target.value);
    setSaved(writeStore(key, e.target.value));
  }

  return (
    <div className="notes">
      <label htmlFor="notes">{STR.notesPanel.privateNotesNotVisibleTo}</label>
      <textarea id="notes" value={notes} onChange={handleChange} />
      <p className={saved ? "hint" : "notice"} role="status">
        {saved ? STR.notesPanel.notesAreSavedAutomaticallyIn : STR.notesPanel.notesAreNotBeingSaved}
      </p>
      <button
        className="btn"
        type="button"
        disabled={!notes.trim()}
        onClick={() => downloadBlob(new Blob([notes], { type: "text/plain;charset=utf-8" }), `notes-${roomId}.txt`)}
      >
        {STR.notesPanel.downloadNotesTxt}
      </button>
    </div>
  );
}
