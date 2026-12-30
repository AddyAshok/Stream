import EndOverlay from "./EndOverlay.jsx";
import VideoTile from "./VideoTile.jsx";

/** Bada remote video, corner mein chhota local video, aur unke upar ke messages. */
export default function Stage({ media, screenStream, remoteStream, remoteName, status, endReason }) {
  const ended = status === "ended";

  return (
    <main className="stage">
      <VideoTile className="remote" stream={remoteStream} label={remoteName}>
        {!remoteStream && !media.error && <p role="status">Doosri taraf ka wait kar rahe hain...</p>}
      </VideoTile>
      <VideoTile
        className="local"
        stream={screenStream || media.stream}
        label={screenStream ? "Aapki screen" : "Aap"}
        mirrored={!screenStream}
        muted
      >
        {!media.camOn && !screenStream && "Camera band hai"}
      </VideoTile>
      {media.error && !ended && (
        <div className="overlay" role="alert">
          <h2>Camera/mic shuru nahi hua</h2>
          <p>{media.error}</p>
          <button className="btn primary" type="button" onClick={() => window.location.reload()}>Dobara try karo</button>
        </div>
      )}
      {ended && <EndOverlay reason={endReason} />}
    </main>
  );
}
