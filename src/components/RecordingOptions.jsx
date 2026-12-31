import { STR } from "../strings.js";

/** Interviewer only: options for the 9:16 reel. 16:9 records the room as it looks on screen. */
export default function RecordingOptions({ options, onChange, isRecording }) {
  return (
    <section className="recording-options">
      <h2>{STR.recordingOptions.recording916Reel}</h2>
      <label htmlFor="quality">{STR.recordingOptions.quality}</label>
      <select id="quality" value={options.quality} disabled={isRecording} onChange={(e) => onChange({ quality: e.target.value })}>
        <option value="1080">1080p (1080x1920)</option>
        <option value="720">{STR.recordingOptions.n720pSlowerDevices}</option>
        <option value="auto">{STR.recordingOptions.autoTestThisDeviceFirst}</option>
      </select>
      <label htmlFor="reel-limit">{STR.recordingOptions.timeLimit}</label>
      <select id="reel-limit" value={options.reelLimit} onChange={(e) => onChange({ reelLimit: Number(e.target.value) })}>
        <option value={90}>{STR.recordingOptions.n90Seconds}</option>
        <option value={180}>{STR.recordingOptions.n3Minutes}</option>
      </select>
      <label className="check">
        <input type="checkbox" checked={options.followSpotlight} onChange={(e) => onChange({ followSpotlight: e.target.checked })} />
        {STR.recordingOptions.recordSpotlightView}
      </label>
    </section>
  );
}
