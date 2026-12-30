/** Neeche ki control bar. Har button ka text batata hai ki dabane par kya hoga. */
export default function Controls({ media, screen, recorder, isLive, disabled, onEnd }) {
  const sharing = Boolean(screen.screenStream);

  function confirmEnd() {
    if (window.confirm("Kya aap sach mein call khatam karna chahte ho?")) onEnd();
  }

  return (
    <nav className="controls" aria-label="Call controls">
      <button className={`btn ${media.micOn ? "" : "off"}`} type="button" disabled={disabled} onClick={media.toggleMic}>
        {media.micOn ? "Mic band karo" : "Mic chalu karo"}
      </button>
      <button className={`btn ${media.camOn ? "" : "off"}`} type="button" disabled={disabled} onClick={media.toggleCam}>
        {media.camOn ? "Camera band karo" : "Camera chalu karo"}
      </button>
      <button className={`btn ${sharing ? "active" : ""}`} type="button" disabled={disabled} onClick={sharing ? screen.stop : screen.start}>
        {sharing ? "Screen share band karo" : "Screen share karo"}
      </button>
      <button
        className={`btn ${recorder.recording ? "active" : ""}`}
        type="button"
        disabled={disabled || !isLive}
        onClick={recorder.recording ? recorder.stop : recorder.start}
      >
        {recorder.recording ? "Recording band karo" : "Recording shuru karo"}
      </button>
      <button className="btn danger" type="button" disabled={disabled} onClick={confirmEnd}>
        Call khatam karo
      </button>
    </nav>
  );
}
