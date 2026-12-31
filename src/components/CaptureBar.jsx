import { formatDuration } from "../lib/utils.js";
import { STR } from "../strings.js";

/** Shown to the interviewer while 16:9 is being set up or recorded. It is not part of the video. */
export default function CaptureBar({ capture, recorder, isHidden }) {
  if (capture.phase === "picking") {
    return <p className="capture-bar" role="status">{STR.common.selectThisTabAndKeep}</p>;
  }
  return (
    <div className={`capture-bar ${isHidden ? "idle" : ""}`}>
      <span className="rec">{STR.common.rec} {formatDuration(recorder.seconds("16:9"))}</span>
      <span role="status">{STR.captureBar.keepThisTabActiveWhile}</span>
      <button className="btn small off" type="button" onClick={() => recorder.stop("16:9")}>{STR.common.stop}</button>
    </div>
  );
}
