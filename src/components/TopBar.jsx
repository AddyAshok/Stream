import { formatDuration } from "../lib/utils.js";

const STATUS_TEXT = {
  connecting: "Connecting",
  waiting: "Waiting",
  connected: "Connected",
  ended: "Ended",
};

export default function TopBar({ isHost, status, seconds, isRecording }) {
  return (
    <header className="topbar">
      <h1 className="app-title">Video Interview</h1>
      <span className="role">{isHost ? "Interviewer" : "Candidate"}</span>
      <span className={`pill ${status}`} role="status">{STATUS_TEXT[status]}</span>
      <span className="topbar-end">
        {isRecording && <span className="rec">REC</span>}
        <span className="timer" role="timer" aria-label="Call ka time">{formatDuration(seconds)}</span>
      </span>
    </header>
  );
}
