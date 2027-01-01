import { useEffect, useRef, useState } from "react";
import css from "./filters.module.css";

const SEND_MS = 120; // while the slider moves

/** Shows my own position at once; the answer of the host's app comes a moment later. */
export default function Intensity({ name, level: saved, max = 100, onChange }) {
  const [level, setLevel] = useState(saved);
  const timer = useRef(0);
  const waiting = useRef(null);
  const latest = useRef(onChange);
  latest.current = onChange;
  const flush = () => {
    clearTimeout(timer.current);
    timer.current = 0;
    if (waiting.current !== null) latest.current(waiting.current);
    waiting.current = null;
  };
  useEffect(() => {
    if (!timer.current) setLevel(saved);
  }, [saved]);
  useEffect(() => flush, []);
  function change(e) {
    const next = Number(e.target.value);
    setLevel(next);
    waiting.current = next;
    timer.current ||= setTimeout(flush, SEND_MS);
  }
  return (
    <label className={css.intensity}>
      <span>Intensity</span>
      <input type="range" min="0" max={max} value={Math.min(level, max)} aria-label={`Intensity of ${name}`} onChange={change} />
      <output>{Math.min(level, max)}</output>
    </label>
  );
}
