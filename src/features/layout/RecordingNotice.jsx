import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import css from "./layout.module.css";

const NOTICE_MS = 7000;

/**
 * For participants: a clear notice when recording starts or someone joins while it runs, and a small
 * sign for as long as it runs. Nobody can switch it off. people: how many are in the call.
 */
export default function RecordingNotice({ isRecording, people }) {
  const [isShown, setIsShown] = useState(false);
  const [full, setFull] = useState(null); // a tile in full screen covers everything outside it
  const before = useRef({ isRecording: false, people: 0 });
  const timer = useRef();
  useEffect(() => {
    const old = before.current;
    before.current = { isRecording, people };
    if (!isRecording) return setIsShown(false);
    if (old.isRecording && people <= old.people) return;
    setIsShown(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setIsShown(false), NOTICE_MS);
  }, [isRecording, people]);
  useEffect(() => {
    const update = () => setFull(document.fullscreenElement);
    document.addEventListener("fullscreenchange", update);
    return () => {
      document.removeEventListener("fullscreenchange", update);
      clearTimeout(timer.current);
    };
  }, []);

  if (!isRecording) return null;
  const parts = (
    <div className={`${css.recording} recording-sign`}>
      {isShown && <p className={css.notice} role="alert">This call is being recorded</p>}
      <span className={css.sign} role="img" aria-label="Recording is on">REC</span>
    </div>
  );
  return createPortal(parts, full || document.body);
}
