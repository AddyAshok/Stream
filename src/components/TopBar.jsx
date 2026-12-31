import { MAX_PARTICIPANTS } from "../config.js";
import { formatDuration } from "../lib/utils.js";
import { STR } from "../strings.js";

const STATUS_TEXT = {
  connecting: STR.topBar.connecting,
  waiting: STR.topBar.waiting,
  ongoing: STR.topBar.ongoing,
  ended: STR.topBar.ended,
  outside: STR.topBar.notJoined,
};

export default function TopBar({ isHost, status, count, seconds, isRecording, invite }) {
  return (
    <header className="topbar">
      <h1 className="app-title">{STR.common.videoInterview}</h1>
      <span className="role">{isHost ? STR.common.interviewer : STR.topBar.candidate}</span>
      <span className={`pill ${status}`} role="status">{STATUS_TEXT[status]}</span>
      <span className="topbar-end">
        {invite}
        {isRecording && <span className="rec">{STR.common.rec}</span>}
        {count > 0 && <span className="count">{count}/{MAX_PARTICIPANTS} {STR.topBar.people}</span>}
        <span className="timer" role="timer" aria-label={STR.topBar.meetingTime}>{formatDuration(seconds)}</span>
      </span>
    </header>
  );
}
