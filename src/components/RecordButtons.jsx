import ControlButton from "./ControlButton.jsx";
import { PreviewIcon, RecordIcon, StopIcon } from "./Icons.jsx";
import { formatDuration } from "../lib/utils.js";

function RecordButton({ format, recorder, disabled }) {
  const isOn = recorder.isRecording(format);
  return (
    <ControlButton
      icon={isOn ? StopIcon : RecordIcon}
      short={isOn ? formatDuration(recorder.seconds(format)) : format}
      className={isOn ? "off" : ""}
      disabled={disabled}
      onClick={() => (isOn ? recorder.stop(format) : recorder.start([format]))}
    >
      {isOn ? <>Stop {format} <span className="rec">REC {formatDuration(recorder.seconds(format))}</span></> : `Record ${format}`}
    </ControlButton>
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
        <ControlButton icon={StopIcon} short="Stop all" className="off" onClick={recorder.stopAll}>Stop all</ControlButton>
      ) : (
        <ControlButton icon={RecordIcon} short="Both" disabled={disabled} onClick={() => recorder.start(["16:9", "9:16"])}>Record both</ControlButton>
      )}
      <ControlButton icon={PreviewIcon} short="Preview" disabled={!canPreview} onClick={onPreview}>Preview</ControlButton>
    </>
  );
}
