/** Text badalne wala toggle button: text batata hai ki dabane par kya hoga. */
function Toggle({ on, onText, offText, tone = "active", ...props }) {
  return <button className={`btn ${on ? tone : ""}`} type="button" {...props}>{on ? onText : offText}</button>;
}

/** Control bar. Focus mode mein yahi floating toolbar ban jata hai. */
export default function Controls({ isHost, media, screen, recorder, view, spotlight, onSpotlight, isLive, disabled, onEnd }) {
  const sharing = Boolean(screen.screenStream);

  function confirmEnd() {
    if (window.confirm("Kya aap sach mein call khatam karna chahte ho?")) onEnd();
  }

  return (
    <nav className={`controls ${view.toolbarIdle ? "idle" : ""}`} aria-label="Call controls">
      <Toggle on={!media.micOn} tone="off" onText="Mic chalu karo" offText="Mic band karo" disabled={disabled} onClick={media.toggleMic} />
      <Toggle on={!media.camOn} tone="off" onText="Camera chalu karo" offText="Camera band karo" disabled={disabled} onClick={media.toggleCam} />
      <Toggle on={sharing} onText="Screen share band karo" offText="Screen share karo" disabled={disabled} onClick={sharing ? screen.stop : screen.start} />
      <Toggle
        on={recorder.recording}
        onText="Recording band karo"
        offText="Recording shuru karo"
        disabled={disabled || !isLive || recorder.starting}
        onClick={recorder.recording ? recorder.stop : recorder.start}
      />
      {isHost && <Toggle on={spotlight} onText="Equal tiles" offText="Spotlight host" disabled={disabled} onClick={onSpotlight} />}
      {isHost && <Toggle on={view.focus} onText="Show UI" offText="Hide UI" onClick={view.toggleFocus} />}
      <Toggle on={view.fullscreen} onText="Exit full screen" offText="Full screen" onClick={view.toggleFullscreen} />
      <button className="btn danger" type="button" disabled={disabled} onClick={confirmEnd}>Call khatam karo</button>
    </nav>
  );
}
