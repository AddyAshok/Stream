import EndOverlay from "./EndOverlay.jsx";
import VideoTile from "./VideoTile.jsx";

/** Do barabar tiles: pehle host, phir candidate. spotlight = sirf host ka tile. */
export default function Stage({ tiles, spotlight, mediaError, ended, endReason }) {
  return (
    <main className={`stage ${spotlight ? "spotlight" : ""}`}>
      {tiles.map((tile) => (
        <VideoTile
          key={tile.isLocal ? "local" : "remote"}
          tile={tile}
          hidden={spotlight && !tile.isHost}
          waitingText={tile.isLocal || mediaError ? "" : "Doosri taraf ka wait kar rahe hain..."}
        />
      ))}
      {mediaError && !ended && (
        <div className="overlay" role="alert">
          <h2>Camera/mic shuru nahi hua</h2>
          <p>{mediaError}</p>
          <button className="btn primary" type="button" onClick={() => window.location.reload()}>Dobara try karo</button>
        </div>
      )}
      {ended && <EndOverlay reason={endReason} />}
    </main>
  );
}
