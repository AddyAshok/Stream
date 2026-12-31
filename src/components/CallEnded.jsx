import { useEffect, useState } from "react";
import { saveProject } from "../editor/engine/db.js";
import { createProject } from "../editor/engine/model.js";
import { isSavingRecording, onRecordingsChange, roomRecordings } from "../editor/recordings.js";

/** Shown to the interviewer after the call: edit the recording for YouTube or Instagram. */
export default function CallEnded({ roomId, isRecorderBusy }) {
  const [recordings, setRecordings] = useState([]);
  const [isSaving, setIsSaving] = useState(isSavingRecording());
  const [error, setError] = useState("");
  useEffect(() => {
    const load = () => {
      setIsSaving(isSavingRecording());
      roomRecordings(roomId).then(setRecordings, () => setError("The recording could not be read in this browser. Your downloaded file is safe: add it in the editor."));
    };
    load();
    return onRecordingsChange(load);
  }, [roomId]);

  async function open(mode) {
    try {
      const project = { ...createProject(`Interview ${new Date().toLocaleDateString()}`, mode), fromRoom: recordings.length ? roomId : "" };
      await saveProject(project);
      window.location.assign(`?edit=${project.id}`);
    } catch (err) {
      setError(`The editor could not be opened: ${err.message}`);
    }
  }

  const isWaiting = isSaving || isRecorderBusy;
  let status = "This call was not recorded. You can still open the editor and add your own clips.";
  if (isWaiting) status = "Saving the recording...";
  else if (recordings.length) status = `${recordings.length} recording${recordings.length > 1 ? "s" : ""} ready to edit. A copy was also downloaded.`;
  return (
    <div className="overlay call-ended" role="region" aria-label="Call ended">
      <h2>Call ended</h2>
      <p role="status">{status}</p>
      {error && <p className="error-text" role="alert">{error}</p>}
      <div className="call-ended-choices">
        <button className="btn primary" type="button" disabled={isWaiting} onClick={() => open("youtube")}>Edit for YouTube</button>
        <button className="btn primary" type="button" disabled={isWaiting} onClick={() => open("instagram")}>Edit for Instagram</button>
      </div>
      <div className="call-ended-choices">
        <a className="btn small" href="?edit=list">Saved projects</a>
        <a className="btn small" href={window.location.pathname}>Create new interview</a>
      </div>
    </div>
  );
}
