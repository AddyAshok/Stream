import { useEffect, useRef, useState } from "react";
import css from "../filters/filters.module.css";
import { arTier, canUseAr, isArPossible } from "./engine.js";
import { AR_GROUPS, arFilterOf } from "./list.js";
import { drawArThumbnail } from "./thumbnail.js";

const SEND_MS = 120; // while the slider moves

function Choice({ id, name, isChosen, onChoose }) {
  const canvasRef = useRef(null);
  useEffect(() => drawArThumbnail(canvasRef.current, id), [id]);
  return (
    <button className={`${css.choice} ${isChosen ? css.chosen : ""}`} type="button" aria-pressed={isChosen} onClick={onChoose}>
      <canvas ref={canvasRef} aria-hidden="true" />
      <span>{name}</span>
    </button>
  );
}

/** Shows my own position at once; the answer of the host's app comes a moment later. */
function Intensity({ chosen, max, onChange }) {
  const [level, setLevel] = useState(chosen.level);
  const timer = useRef(0);
  const waiting = useRef(null);
  const flush = () => {
    clearTimeout(timer.current);
    timer.current = 0;
    if (waiting.current !== null) onChange(waiting.current);
    waiting.current = null;
  };
  useEffect(() => {
    if (!timer.current) setLevel(chosen.level);
  }, [chosen.level]);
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
      <input type="range" min="0" max={max} value={Math.min(level, max)} aria-label={`Intensity of ${arFilterOf(chosen.id)?.name}`} onChange={change} />
      <output>{Math.min(level, max)}</output>
    </label>
  );
}

/** Host only, added to the list of who may use filters. */
export function ArSettings({ settings, isOff, actions }) {
  return (
    <section className={css.section} aria-label="AR filters for everyone">
      <label className="check"><input type="checkbox" role="switch" checked={isOff} onChange={(e) => actions.setArOff(e.target.checked)} />Turn off AR for everyone</label>
      {settings.length > 0 && <h3>Highest intensity</h3>}
      <div className={css.people}>
        {settings.map(({ id, name, max }) => (
          <label key={id} className={css.limit}>
            {name}
            <select value={max} onChange={(e) => actions.setArMax(id, Number(e.target.value))}>
              {[25, 50, 75, 100].map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
        ))}
      </div>
    </section>
  );
}

/** My AR filter. access: { chosen, max, isOff, isHeld } from the host's app. */
export default function ArPanel({ access, actions, isCameraOn }) {
  const [isExplained, setIsExplained] = useState(false);
  const okRef = useRef(null);
  useEffect(() => okRef.current?.focus(), [isExplained]);
  const { chosen, max, isOff, isHeld } = access;
  const choose = (id) => () => actions.setAr(id, arFilterOf(id)?.start);
  const groups = AR_GROUPS.map((g) => ({ ...g, filters: g.filters.filter((f) => isArPossible(f.id)) })).filter((g) => g.filters.length);
  const missing = AR_GROUPS.flatMap((g) => g.filters).filter((f) => !isArPossible(f.id));
  if (!canUseAr()) return <p className="hint">This browser cannot use AR filters. Use Chrome or Edge.</p>;
  if (isOff) return <p className="hint" role="status">AR filters are turned off for everyone.</p>;
  return (
    <section className={css.section} aria-label="AR filters for my video">
      <h3>AR filters for my video</h3>
      {!isCameraOn && <p className="hint">Turn on your camera to see the filter.</p>}
      {isHeld && <p className="hint" role="status">AR filters are off during this recording.</p>}
      {chosen && <Intensity key={chosen.id} chosen={chosen} max={max} onChange={(level) => actions.setAr(chosen.id, level)} />}
      <div className={css.grid}><Choice id="" name="None" isChosen={!chosen} onChoose={choose("")} /></div>
      {groups.map((group) => (
        <div key={group.name} className={css.section} role="group" aria-label={group.name}>
          <h4>{group.name}</h4>
          <div className={css.grid}>
            {group.filters.map(({ id, name }) => <Choice key={id} id={id} name={name} isChosen={chosen?.id === id} onChoose={choose(id)} />)}
          </div>
        </div>
      ))}
      {arTier() === "low" && <button className="btn small" type="button" onClick={() => setIsExplained(true)}>{missing.length} more filters: why not here?</button>}
      {isExplained && (
        <div className={css.explain} role="alertdialog" aria-label="Not supported on this device">
          <div>
            <h3>Not supported on this device</h3>
            <p>These filters follow the whole face and need a faster device: {missing.map((f) => f.name).join(", ")}.</p>
            <button ref={okRef} className="btn small primary" type="button" onClick={() => setIsExplained(false)}>OK</button>
          </div>
        </div>
      )}
    </section>
  );
}
