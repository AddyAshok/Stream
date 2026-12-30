import { formatDuration } from "../lib/utils.js";

function RecordButton({ format, recorder, disabled }) {
  const isOn = recorder.isRecording(format);
  return (
    <button
      className={`btn ${isOn ? "off" : ""}`}
      type="button"
      disabled={disabled}
      onClick={() => (isOn ? recorder.stop(format) : recorder.start([format]))}
    >
      {isOn ? <>Stop {format} <span className="rec">REC {formatDuration(recorder.seconds(format))}</span></> : `Record ${format}`}
    </button>
  );
}

/** Interviewer only: record landscape, reel or both, and check the look first. */
export default function RecordButtons({ recorder, isLive, canPreview, onPreview }) {
  const disabled = !isLive || recorder.starting;
  return (
    <>
      <RecordButton format="16:9" recorder={recorder} disabled={disabled} />
      <RecordButton format="9:16" recorder={recorder} disabled={disabled} />
      {recorder.recording ? (
        <button className="btn off" type="button" onClick={recorder.stopAll}>Stop all</button>
      ) : (
        <button className="btn" type="button" disabled={disabled} onClick={() => recorder.start(["16:9", "9:16"])}>Record both</button>
      )}
      <button className="btn" type="button" disabled={!canPreview} onClick={onPreview}>Preview</button>
    </>
  );
}
