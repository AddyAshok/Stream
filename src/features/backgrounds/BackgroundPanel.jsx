import { useEffect, useRef } from "react";
import ChoicePermissions from "../../components/ChoicePermissions.jsx";
import css from "../filters/filters.module.css";
import { drawThumbnail } from "../filters/thumbnail.js";
import { usePopup } from "../layout/usePopup.js";
import { backgroundLimit, canChangeBackground } from "./engine.js";
import { SCENES, thumbnailUrl } from "./list.js";

function Choice({ id, name, isChosen, onChoose }) {
  const canvasRef = useRef(null);
  const isScene = Object.hasOwn(SCENES, id);
  useEffect(() => {
    if (!isScene) drawThumbnail(canvasRef.current, id);
  }, [id, isScene]);
  return (
    <button className={`${css.choice} ${isChosen ? css.chosen : ""}`} type="button" aria-pressed={isChosen} onClick={onChoose}>
      {isScene ? <img src={thumbnailUrl(id)} alt="" width="160" height="90" loading="lazy" decoding="async" /> : <canvas ref={canvasRef} aria-hidden="true" />}
      <span>{name}</span>
    </button>
  );
}

/** The background of my own video, and for the host who else may change theirs. settings: host only. */
export default function BackgroundPanel({ background, settings, isHeld, actions, isCameraOn, anchor, onClose }) {
  const ref = useRef(null);
  const { place, close, onKeyDown } = usePopup({ ref, anchor, onClose });
  const isPossible = canChangeBackground();
  const hasScenes = backgroundLimit() === "scenes";
  const choose = (id) => () => actions.setBackground(id);
  const list = [["", "None"], ...(isPossible ? [["blur", "Blur"], ...(hasScenes ? Object.entries(SCENES) : [])] : [])];
  return (
    <div ref={ref} className={`${css.panel} ${css.wide} sheet`} style={place} role="dialog" aria-label="Background" onKeyDown={onKeyDown}>
      <header className={`${css.header} sheet-header`}><h2>Background</h2><button className="btn small" type="button" aria-label="Close background" onClick={close}>X</button></header>
      {settings && (
        <ChoicePermissions title="Who can change background" people={settings.people} onAllow={actions.setMayChangeBackground} onAllowAll={actions.setAllMayChangeBackground} css={css}>
          <label className="check"><input type="checkbox" checked={settings.inRecording} onChange={(e) => actions.setBackgroundsInRecording(e.target.checked)} />Show backgrounds in recordings</label>
          {!settings.inRecording && <p className="hint">While you record, everyone's real background is shown, in the call too.</p>}
        </ChoicePermissions>
      )}
      <section className={css.section} aria-label="Background of my video">
        <h3>Background of my video</h3>
        {!isPossible && <p className="hint">This browser cannot change the background. Use Chrome or Edge.</p>}
        {isPossible && !hasScenes && <p className="hint">This device can use Blur. Scenes need a laptop or desktop.</p>}
        {isHeld && <p className="hint" role="status">Backgrounds are off during this recording.</p>}
        {isPossible && !isCameraOn && <p className="hint">Turn on your camera to see the background.</p>}
        <div className={`${css.grid} ${css.five}`}>
          {list.map(([id, name]) => <Choice key={id} id={id} name={name} isChosen={background === id} onChoose={choose(id)} />)}
        </div>
      </section>
    </div>
  );
}
