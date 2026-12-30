/** Interviewer only: how the next recording should look. */
export default function RecordingOptions({ quality, onQuality, followSpotlight, onFollowSpotlight, isRecording }) {
  return (
    <section className="recording-options">
      <h2>Recording</h2>
      <label htmlFor="quality">Quality</label>
      <select id="quality" value={quality} disabled={isRecording} onChange={(e) => onQuality(e.target.value)}>
        <option value="auto">Auto (best for this device)</option>
        <option value="1080">1920x1080</option>
        <option value="720">1280x720 (slower devices)</option>
      </select>
      <label className="check">
        <input type="checkbox" checked={followSpotlight} onChange={(e) => onFollowSpotlight(e.target.checked)} />
        Record spotlight view
      </label>
    </section>
  );
}
