import { useEffect, useRef, useState } from "react";
import Intensity from "../filters/Intensity.jsx";
import css from "../filters/filters.module.css";
import { canUseLooks, isBasic, isLookPossible } from "./engine.js";
import { lookOf, PACKS, TINTS, thumbnailUrl } from "./list.js";

function Choice({ look, isChosen, onChoose }) {
  return (
    <button className={`${css.choice} ${isChosen ? css.chosen : ""}`} type="button" aria-pressed={isChosen} onClick={onChoose}>
      <img src={thumbnailUrl(look?.id || "none")} alt="" width="120" height="90" loading="lazy" />
      <span>{look?.name || "None"}{look && isBasic(look) && <small className={css.basic}>Basic</small>}</span>
    </button>
  );
}

/** Host only. people: see forHost in rules.js. */
export function LookSettings({ pack, people, isOff, tints, actions }) {
  return (
    <section className={css.section} aria-label={`${PACKS[pack].name} for everyone`}>
      <label className={`check ${css.tall}`}><input type="checkbox" role="switch" checked={isOff} onChange={(e) => actions.setLooksOff(e.target.checked)} />Turn off Enhance and Natural for everyone</label>
      {people.map(({ id, name, isAllowed, [pack]: chosen }) => (
        <div key={id} className={css.status}>
          <span>{name}: {lookOf(chosen?.id)?.name || "None"}</span>
          <button className={`btn small ${isAllowed ? "active" : ""}`} type="button" role="switch" aria-checked={isAllowed} aria-label={`${name} can use filters`} onClick={() => actions.setMayFilter(id, !isAllowed)}>{isAllowed ? "Allowed" : "Blocked"}</button>
        </div>
      ))}
      {pack === "enhance" && (
        <div className={css.people} role="group" aria-label="Colors of Gradient tint">
          {tints.map((chosen, place) => (
            <label key={place} className={css.limit}>
              {`Tint color ${place + 1}`}
              <span className={css.dot} style={{ background: TINTS[chosen][1] }} aria-hidden="true" />
              <select value={chosen} onChange={(e) => actions.setTints(tints.map((old, i) => (i === place ? Number(e.target.value) : old)))}>
                {TINTS.map(([name], i) => <option key={name} value={i}>{name}</option>)}
              </select>
            </label>
          ))}
        </div>
      )}
    </section>
  );
}

/** My look from one pack. access: { chosen: { enhance, natural }, isOff, isHeld } from the host's app. */
export default function LookPanel({ pack, access, actions, isCameraOn }) {
  const [isExplained, setIsExplained] = useState(false);
  const okRef = useRef(null);
  useEffect(() => okRef.current?.focus(), [isExplained]);
  const { name, groups } = PACKS[pack];
  const chosen = access.chosen[pack];
  if (!canUseLooks()) return <p className="hint">This browser cannot use {name}. Please update it, or use Chrome or Edge.</p>;
  if (access.isOff) return <p className="hint" role="status">{name} is turned off for everyone.</p>;
  const choose = (look) => () => actions.setLook(pack, look?.id || "", look?.start);
  const missing = groups.flatMap((g) => g.looks).filter((look) => !isLookPossible(look));
  return (
    <section className={css.section} aria-label={`${name} for my video`}>
      <h3>{name} for my video</h3>
      {!isCameraOn && <p className="hint">Turn on your camera to see the filter.</p>}
      {access.isHeld && <p className="hint" role="status">{name} is off during this recording.</p>}
      {chosen && <Intensity key={chosen.id} name={lookOf(chosen.id).name} level={chosen.level} onChange={(level) => actions.setLook(pack, chosen.id, level)} />}
      <div className={`${css.grid} ${css.five}`}><Choice isChosen={!chosen} onChoose={choose(null)} /></div>
      {groups.map((group) => ({ ...group, looks: group.looks.filter(isLookPossible) })).filter((g) => g.looks.length).map((group) => (
        <div key={group.name} className={css.section} role="group" aria-label={group.name}>
          <h4>{group.name}</h4>
          {group.looks.every((look) => look.area === "skin" && isBasic(look)) && <p className="hint">Basic skin look: a gentle change of the whole picture on this device.</p>}
          <div className={`${css.grid} ${css.five}`}>
            {group.looks.map((look) => <Choice key={look.id} look={look} isChosen={chosen?.id === look.id} onChoose={choose(look)} />)}
          </div>
        </div>
      ))}
      {missing.length > 0 && <button className="btn small" type="button" onClick={() => setIsExplained(true)}>{missing.length} more filters: why not here?</button>}
      {isExplained && (
        <div className={css.explain} role="alertdialog" aria-label="Not supported on this device">
          <div>
            <h3>Not supported on this device</h3>
            <p>These filters need a faster device: {missing.map((look) => look.name).join(", ")}.</p>
            <button ref={okRef} className="btn small primary" type="button" onClick={() => setIsExplained(false)}>OK</button>
          </div>
        </div>
      )}
    </section>
  );
}
