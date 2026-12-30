import { formatDuration } from "../lib/utils.js";

/** Shown to the interviewer while 16:9 is being set up or recorded. It is not part of the video. */
export default function CaptureBar({ capture, recorder, isHidden }) {
  if (capture.phase === "picking") {
    return <p className="capture-bar" role="status">Is tab ko select karein aur 'Share tab audio' ON rakhein.</p>;
  }
  return (
    <div className={`capture-bar ${isHidden ? "idle" : ""}`}>
      <span className="rec">REC {formatDuration(recorder.seconds("16:9"))}</span>
      <span role="status">Recording ke waqt is tab ko active rakhein</span>
      <button className="btn small off" type="button" onClick={() => recorder.stop("16:9")}>Stop</button>
    </div>
  );
}
