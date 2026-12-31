import { useEffect, useRef, useState } from "react";
import { canShareWholeScreen } from "../lib/device.js";

/** Phones: choose what to share. Most phone browsers cannot capture the screen itself. */
export function PhoneShareDialog({ screen, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.showModal();
  }, []);

  function choose(e) {
    const files = [...e.target.files];
    e.target.value = ""; // allows choosing the same file again
    if (!files.length) return;
    onClose();
    screen.startFiles(files);
  }

  return (
    <dialog ref={ref} className="preview-modal share-dialog" aria-labelledby="share-title" onClose={onClose}>
      <header>
        <h2 id="share-title">Share with everyone</h2>
        <button className="btn small" type="button" aria-label="Close" onClick={() => ref.current.close()}>X</button>
      </header>
      {canShareWholeScreen() && <button className="btn primary" type="button" onClick={() => { onClose(); screen.start(); }}>Whole screen</button>}
      <label className="btn primary">Photos or screenshots<input className="sr-only" type="file" accept="image/*" multiple onChange={choose} /></label>
      <label className="btn primary">Video<input className="sr-only" type="file" accept="video/*" onChange={choose} /></label>
      {!canShareWholeScreen() && (
        <p className="hint">This phone's browser does not let websites show the whole screen. To show another app, take a screenshot of it and share it here. For live screen sharing, join from a computer.</p>
      )}
    </dialog>
  );
}

/** While sharing photos or a video: what others see, with the buttons to control it. */
export function PhoneShareBar({ share, isPlaying, onStop }) {
  const holder = useRef(null);
  const [index, setIndex] = useState(0);
  useEffect(() => {
    setIndex(0);
    holder.current.replaceChildren(share.canvas);
  }, [share]);
  const go = (next) => {
    setIndex(next);
    share.show(next);
  };
  return (
    <section className="share-bar" aria-label="You are sharing">
      <div ref={holder} className="share-picture" />
      <div className="share-buttons">
        <strong role="status">{share.isVideo ? "Sharing a video" : `Sharing photo ${index + 1} of ${share.count}`}</strong>
        {share.isVideo && <button className="btn small primary" type="button" onClick={share.toggle}>{isPlaying ? "Pause" : "Play"}</button>}
        {share.count > 1 && !share.isVideo && (
          <>
            <button className="btn small" type="button" disabled={!index} onClick={() => go(index - 1)}>Back</button>
            <button className="btn small" type="button" disabled={index === share.count - 1} onClick={() => go(index + 1)}>Next</button>
          </>
        )}
        <button className="btn small danger" type="button" onClick={onStop}>Stop sharing</button>
      </div>
    </section>
  );
}
