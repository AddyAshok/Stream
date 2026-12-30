import { useState } from "react";
import { downloadBlob, readStore, writeStore } from "../lib/utils.js";

/** Interviewer ke private notes; sirf is browser ke localStorage mein save hote hain. */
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
      <label htmlFor="notes">Private notes (candidate ko nahi dikhte)</label>
      <textarea id="notes" value={notes} onChange={handleChange} />
      <p className={saved ? "hint" : "notice"} role="status">
        {saved ? "Notes is browser mein apne aap save hote hain." : "Notes save nahi ho rahe. Band karne se pehle download kar lo."}
      </p>
      <button
        className="btn"
        type="button"
        disabled={!notes.trim()}
        onClick={() => downloadBlob(new Blob([notes], { type: "text/plain;charset=utf-8" }), `notes-${roomId}.txt`)}
      >
        Notes download karo (.txt)
      </button>
    </div>
  );
}
