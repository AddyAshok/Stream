import { useEffect, useRef, useState } from "react";
import ChoicePermissions from "../../components/ChoicePermissions.jsx";
import ArPanel, { ArSettings } from "../ar/ArPanel.jsx";
import LookPanel, { LookSettings } from "../looks/LookPanel.jsx";
import { PACK_IDS, PACKS } from "../looks/list.js";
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

/** Filters for my own video, and for the host who else may use them. settings: host only. ar: see ArPanel.jsx. looks: see LookPanel.jsx. */
export default function FiltersPanel({ filter, ar, looks, settings, actions, isCameraOn, anchor, onClose }) {
  const ref = useRef(null);
  const [tab, setTab] = useState(ar.chosen ? "ar" : "fun");
  const isPack = PACK_IDS.includes(tab);
  const { place, close, onKeyDown } = usePopup({ ref, anchor, onClose, content: tab });
  const isPaused = useFilterPaused();
  const hasEffects = canUseEffects();
  const list = FILTERS.filter(({ id, effect }) => (effect ? hasEffects : id !== "blur" || canBlur()));
  const choose = (id) => () => {
    resumeFilters();
    actions.setFilter(id);
  };
  return (
    <div ref={ref} className={`${css.panel} ${isPack ? css.wide : ""} sheet`} style={place} role="dialog" aria-label="Filters" onKeyDown={onKeyDown}>
      <header className={`${css.header} sheet-header`}><h2>Filters</h2><button className="btn small" type="button" aria-label="Close filters" onClick={close}>X</button></header>
      {settings && (
        <ChoicePermissions title="Who can use filters" people={settings.people} onAllow={actions.setMayFilter} onAllowAll={actions.setAllMayFilter} css={css}>
          <label className="check"><input type="checkbox" checked={settings.inRecording} onChange={(e) => actions.setFiltersInRecording(e.target.checked)} />Show filters in recordings</label>
        </ChoicePermissions>
      )}
      <div className={css.tabs} role="tablist" aria-label="Kind of filter">
        {[["fun", "Fun filters"], ["ar", "AR filters"], ...PACK_IDS.map((id) => [id, PACKS[id].name])].map(([id, name]) => (
          <button key={id} className={`btn small ${tab === id ? "active" : ""}`} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{name}</button>
        ))}
      </div>
      {tab === "ar" && settings && <ArSettings settings={settings.ar} isOff={ar.isOff} actions={actions} />}
      {tab === "ar" && <ArPanel access={ar} actions={actions} isCameraOn={isCameraOn} />}
      {isPack && settings && <LookSettings pack={tab} people={settings.looks} isOff={looks.isOff} tints={looks.tints} actions={actions} />}
      {isPack && <LookPanel key={tab} pack={tab} access={looks} actions={actions} isCameraOn={isCameraOn} />}
      {tab === "fun" && <section className={css.section} aria-label="Filters for my video">
        <h3>Filters for my video</h3>
        {!isCameraOn && <p className="hint">Turn on your camera to see the filter.</p>}
        {isPaused && <p className="hint" role="status">Filters are paused on this device. Choose a filter to try again.</p>}
        <div className={css.grid}>
          <Choice id="" name="None" isChosen={!filter} onChoose={choose("")} />
          {list.map(({ id, name }) => <Choice key={id} id={id} name={name} isChosen={filter === id} onChoose={choose(id)} />)}
        </div>
      </section>}
    </div>
  );
}
