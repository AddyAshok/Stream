import { useEffect, useState } from "react";
import { saveProject } from "../editor/engine/db.js";
import { createProject } from "../editor/engine/model.js";
import { isSavingRecording, onRecordingsChange, roomRecordings } from "../editor/recordings.js";
import { STR } from "../strings.js";

/** Shown to the interviewer after the call: edit the recording for YouTube or Instagram. */
export default function CallEnded({ roomId, isRecorderBusy }) {
  const [recordings, setRecordings] = useState([]);
  const [isSaving, setIsSaving] = useState(isSavingRecording());
  const [error, setError] = useState("");
  useEffect(() => {
    const load = () => {
      setIsSaving(isSavingRecording());
      roomRecordings(roomId).then(setRecordings, () => setError(STR.callEnded.theRecordingCouldNotBe));
    };
    load();
    return onRecordingsChange(load);
  }, [roomId]);

  async function open(mode) {
    try {
      const project = { ...createProject(STR.callEnded.interview(new Date().toLocaleDateString()), mode), fromRoom: recordings.length ? roomId : "" };
      await saveProject(project);
      window.location.assign(`?edit=${project.id}`);
    } catch (err) {
      setError(STR.callEnded.theEditorCouldNotBe(err.message));
    }
  }

  const isWaiting = isSaving || isRecorderBusy;
  let status = STR.callEnded.thisCallWasNotRecorded;
  if (isWaiting) status = STR.callEnded.savingTheRecording;
  else if (recordings.length) status = STR.callEnded.recordingReadyToEditA(recordings.length, recordings.length > 1 ? "s" : "");
  return (
    <div className="overlay call-ended" role="region" aria-label={STR.callEnded.callEnded}>
      <h2>{STR.callEnded.callEnded}</h2>
      <p role="status">{status}</p>
      {error && <p className="error-text" role="alert">{error}</p>}
      <div className="call-ended-choices">
        <button className="btn primary" type="button" disabled={isWaiting} onClick={() => open("youtube")}>{STR.callEnded.editForYoutube}</button>
        <button className="btn primary" type="button" disabled={isWaiting} onClick={() => open("instagram")}>{STR.callEnded.editForInstagram}</button>
      </div>
      <div className="call-ended-choices">
        <a className="btn small" href="?edit=list">{STR.callEnded.savedProjects}</a>
        <a className="btn small" href={window.location.pathname}>{STR.callEnded.createNewInterview}</a>
      </div>
    </div>
  );
}
