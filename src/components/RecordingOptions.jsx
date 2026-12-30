/** Interviewer only: options for the 9:16 reel. 16:9 records the room as it looks on screen. */
export default function RecordingOptions({ options, onChange, isRecording }) {
  return (
    <section className="recording-options">
      <h2>Recording (9:16 reel)</h2>
      <label htmlFor="quality">Quality</label>
      <select id="quality" value={options.quality} disabled={isRecording} onChange={(e) => onChange({ quality: e.target.value })}>
        <option value="1080">1080p (1080x1920)</option>
        <option value="720">720p (slower devices)</option>
        <option value="auto">Auto (test this device first)</option>
      </select>
      <label htmlFor="reel-limit">Time limit</label>
      <select id="reel-limit" value={options.reelLimit} onChange={(e) => onChange({ reelLimit: Number(e.target.value) })}>
        <option value={90}>90 seconds</option>
        <option value={180}>3 minutes</option>
      </select>
      <label className="check">
        <input type="checkbox" checked={options.followSpotlight} onChange={(e) => onChange({ followSpotlight: e.target.checked })} />
        Record spotlight view
      </label>
    </section>
  );
}
