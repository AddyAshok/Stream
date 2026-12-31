import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePopup } from "../layout/usePopup.js";
import { Character } from "./Character.jsx";
import { GROUPS, MIN_GAP_MS } from "./specials.js";
import css from "./specials.module.css";

function SpecialsPopup({ anchor, disabled, onSend, onClose }) {
  const ref = useRef(null);
  const { place, close, onKeyDown } = usePopup({ ref, anchor, onClose });
  return (
    <div ref={ref} className={`${css.popup} sheet`} style={place} role="dialog" aria-labelledby="specials-title" onKeyDown={onKeyDown}>
      <header className={`${css.header} sheet-header`}>
        <h2 id="specials-title">Host Specials</h2>
        <button className="btn small" type="button" aria-label="Close Host Specials" onClick={close}>X</button>
      </header>
      {GROUPS.map(({ name, items }) => (
        <section key={name} aria-label={name}>
          <h3>{name}</h3>
          <div className={css.grid}>
            {items.map(({ id, kind, emoji, label }) => (
              <button key={id} type="button" className={css.item} disabled={disabled} onClick={(e) => onSend(id) && !e.shiftKey && close()}>
                <span aria-hidden="true">{kind === "emotion" ? <Character emotion={id} /> : emoji}</span>{label}
              </button>
            ))}
          </div>
        </section>
      ))}
      <p className="hint keyboard-only">Hold Shift to send several.</p>
    </div>
  );
}

/** Host only: the button in the reaction section and its popup. */
export default function SpecialsButton({ disabled, onSend }) {
  const [anchor, setAnchor] = useState(null);
  const lastSent = useRef(-MIN_GAP_MS);

  function send(id) {
    if (performance.now() - lastSent.current < MIN_GAP_MS) return false;
    lastSent.current = performance.now();
    onSend(id);
    return true;
  }

  return (
    <>
      <button type="button" className="btn small" aria-haspopup="dialog" aria-expanded={Boolean(anchor)} disabled={disabled} onClick={(e) => setAnchor(anchor ? null : e.currentTarget)}>Specials</button>
      {anchor && createPortal(<SpecialsPopup anchor={anchor} disabled={disabled} onSend={send} onClose={() => setAnchor(null)} />, anchor.closest(".room-body"))}
    </>
  );
}
