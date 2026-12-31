import ControlButton from "./ControlButton.jsx";
import { PreviewIcon, RecordIcon, StopIcon } from "./Icons.jsx";
import { formatDuration } from "../lib/utils.js";
import { STR } from "../strings.js";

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
      {isOn ? <>{STR.common.stop} {format} <span className="rec">{formatDuration(recorder.seconds(format))}</span></> : recorder.starting === format ? STR.recordButtons.starting : STR.recordButtons.record(format)}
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
        <ControlButton icon={StopIcon} short={STR.recordButtons.stopAll} className="off" onClick={recorder.stopAll}>{STR.recordButtons.stopAll}</ControlButton>
      ) : (
        <ControlButton icon={RecordIcon} short={STR.recordButtons.both} disabled={disabled} onClick={() => recorder.start(["16:9", "9:16"])}>{STR.recordButtons.recordBoth}</ControlButton>
      )}
      <ControlButton icon={PreviewIcon} short={STR.common.preview} disabled={!canPreview} onClick={onPreview}>{STR.common.preview}</ControlButton>
    </>
  );
}
