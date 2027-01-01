import { useEffect, useRef, useState } from "react";
import { usePopup } from "../layout/usePopup.js";
import { canBlur } from "./blurBackground.js";
import { canUseEffects } from "./effect.js";
import { useFilterPaused } from "./FilterView.jsx";
import { FILTERS } from "./list.js";
import { resumeFilters } from "./loop.js";
import { drawThumbnail } from "./thumbnail.js";
import css from "./filters.module.css";

function Choice({ id, name, isChosen, onChoose }) {
  const canvasRef = useRef(null);
  useEffect(() => drawThumbnail(canvasRef.current, id), [id]);
  return (
    <button className={`${css.choice} ${isChosen ? css.chosen : ""}`} type="button" aria-pressed={isChosen} onClick={onChoose}>
      <canvas ref={canvasRef} aria-hidden="true" />
      <span>{name}</span>
    </button>
  );
}

function Permissions({ settings, actions }) {
  const [said, setSaid] = useState(""); // for screen readers
  const { people } = settings;
  const allowAll = (isOn) => () => {
    actions.setAllMayFilter(isOn);
    setSaid(isOn ? "Everyone is allowed" : "Everyone is blocked");
  };
  return (
    <section className={css.section} aria-label="Who can use filters">
      <h3>Who can use filters</h3>
      {!people.length && <p className="hint">No participants in the room yet.</p>}
      <div className={css.people}>
        {people.map(({ id, name, isAllowed }) => (
          <button
            key={id}
            type="button"
            role="switch"
            aria-checked={isAllowed}
            className={`btn small ${isAllowed ? "active" : ""}`}
            onClick={() => {
              actions.setMayFilter(id, !isAllowed);
              setSaid(`${name}: ${isAllowed ? "Blocked" : "Allowed"}`);
            }}
          >
            {name}: {isAllowed ? "Allowed" : "Blocked"}
          </button>
        ))}
      </div>
      {people.length > 0 && (
        <div className={css.people}>
          <button className="btn small" type="button" disabled={people.every((p) => p.isAllowed)} onClick={allowAll(true)}>Allow all</button>
          <button className="btn small" type="button" disabled={!people.some((p) => p.isAllowed)} onClick={allowAll(false)}>Block all</button>
        </div>
      )}
      <label className="check"><input type="checkbox" checked={settings.inRecording} onChange={(e) => actions.setFiltersInRecording(e.target.checked)} />Show filters in recordings</label>
      <p className="sr-only" aria-live="polite">{said}</p>
    </section>
  );
}

/** Filters for my own video, and for the host who else may use them. settings: host only. */
export default function FiltersPanel({ filter, settings, actions, isCameraOn, anchor, onClose }) {
  const ref = useRef(null);
  const { place, close, onKeyDown } = usePopup({ ref, anchor, onClose });
  const isPaused = useFilterPaused();
  const hasEffects = canUseEffects();
  const list = FILTERS.filter(({ id, effect }) => (effect ? hasEffects : id !== "blur" || canBlur()));
  const choose = (id) => () => {
    resumeFilters();
    actions.setFilter(id);
  };
  return (
    <div ref={ref} className={`${css.panel} sheet`} style={place} role="dialog" aria-label="Filters" onKeyDown={onKeyDown}>
      <header className={`${css.header} sheet-header`}><h2>Filters</h2><button className="btn small" type="button" aria-label="Close filters" onClick={close}>X</button></header>
      {settings && <Permissions settings={settings} actions={actions} />}
      <section className={css.section} aria-label="Filters for my video">
        <h3>Filters for my video</h3>
        {!isCameraOn && <p className="hint">Turn on your camera to see the filter.</p>}
        {isPaused && <p className="hint" role="status">Filters are paused on this device. Choose a filter to try again.</p>}
        <div className={css.grid}>
          <Choice id="" name="None" isChosen={!filter} onChoose={choose("")} />
          {list.map(({ id, name }) => <Choice key={id} id={id} name={name} isChosen={filter === id} onChoose={choose(id)} />)}
        </div>
      </section>
    </div>
  );
}
