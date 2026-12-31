import { useEffect, useRef, useState } from "react";
import { canShareWholeScreen } from "../lib/device.js";
import { STR } from "../strings.js";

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
    <dialog ref={ref} className="preview-modal share-dialog sheet" aria-labelledby="share-title" onClose={onClose}>
      <header className="sheet-header">
        <h2 id="share-title">{STR.phoneShare.shareWithEveryone}</h2>
        <button className="btn small" type="button" aria-label={STR.common.close} onClick={() => ref.current.close()}>X</button>
      </header>
      {canShareWholeScreen() && <button className="btn primary" type="button" onClick={() => { onClose(); screen.start(); }}>{STR.phoneShare.wholeScreen}</button>}
      <label className="btn primary">{STR.phoneShare.photosOrScreenshots}<input className="sr-only" type="file" accept="image/*" multiple onChange={choose} /></label>
      <label className="btn primary">{STR.common.video}<input className="sr-only" type="file" accept="video/*" onChange={choose} /></label>
      {!canShareWholeScreen() && (
        <p className="hint">{STR.phoneShare.thisPhoneSBrowserDoes}</p>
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
    <section className="share-bar" aria-label={STR.phoneShare.youAreSharing}>
      <div ref={holder} className="share-picture" />
      <div className="share-buttons">
        <strong role="status">{share.isVideo ? STR.phoneShare.sharingAVideo : STR.phoneShare.sharingPhotoOf(index + 1, share.count)}</strong>
        {share.isVideo && <button className="btn small primary" type="button" onClick={share.toggle}>{isPlaying ? STR.common.pause : STR.common.play}</button>}
        {share.count > 1 && !share.isVideo && (
          <>
            <button className="btn small" type="button" disabled={!index} onClick={() => go(index - 1)}>{STR.phoneShare.back}</button>
            <button className="btn small" type="button" disabled={index === share.count - 1} onClick={() => go(index + 1)}>{STR.phoneShare.next}</button>
          </>
        )}
        <button className="btn small danger" type="button" onClick={onStop}>{STR.common.stopSharing}</button>
      </div>
    </section>
  );
}
