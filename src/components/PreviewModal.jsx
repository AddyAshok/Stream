import { useEffect, useRef } from "react";
import PreviewCanvas from "./PreviewCanvas.jsx";
import PreviewSettings from "./PreviewSettings.jsx";
import { STR } from "../strings.js";

/**
 * Live 16:9 and 9:16 previews with their settings. Drawing stops when this unmounts.
 * The native <dialog> gives Escape to close and keeps keyboard focus inside.
 */
export default function PreviewModal({ studio, placeholders, onClose }) {
  const dialogRef = useRef(null);
  useEffect(() => {
    dialogRef.current.showModal();
  }, []);

  return (
    <dialog ref={dialogRef} className="preview-modal" aria-labelledby="preview-title" onClose={onClose}>
      <header>
        <h2 id="preview-title">{STR.previewModal.recordingPreview}</h2>
        <button className="btn small" type="button" aria-label={STR.previewModal.closePreview} onClick={() => dialogRef.current.close()}>X</button>
      </header>
      <div className="previews">
        <PreviewCanvas title="16:9 (Screen / YouTube)" format="16:9" width={480} height={270} draw={studio.draw} placeholders={placeholders} />
        <PreviewCanvas title="9:16 (Reel / Instagram)" format="9:16" width={270} height={480} draw={studio.draw} placeholders={placeholders} />
      </div>
      <p className="hint">{STR.previewModal.n169RecordsTheRoom}</p>
      <PreviewSettings settings={studio.settings} onChange={studio.change} />
    </dialog>
  );
}
