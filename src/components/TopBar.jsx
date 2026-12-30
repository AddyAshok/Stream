import { MAX_PARTICIPANTS } from "../config.js";
import { formatDuration } from "../lib/utils.js";

const STATUS_TEXT = {
  connecting: "Connecting",
  waiting: "Waiting",
  ongoing: "Ongoing",
  ended: "Ended",
  outside: "Not joined",
};

export default function TopBar({ isHost, status, count, seconds, isRecording }) {
  return (
    <header className="topbar">
      <h1 className="app-title">Video Interview</h1>
      <span className="role">{isHost ? "Interviewer" : "Candidate"}</span>
      <span className={`pill ${status}`} role="status">{STATUS_TEXT[status]}</span>
      <span className="topbar-end">
        {isRecording && <span className="rec">REC</span>}
        {count > 0 && <span className="count">{count}/{MAX_PARTICIPANTS} people</span>}
        <span className="timer" role="timer" aria-label="Meeting time">{formatDuration(seconds)}</span>
      </span>
    </header>
  );
}
