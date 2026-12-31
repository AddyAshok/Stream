import { useEffect, useRef, useState } from "react";
import css from "./ReactionSettings.module.css";

const TOGGLES = [
  ["floating", "Floating reactions (React mode)"],
  ["chat", "Emoji in chat (Chat mode)"],
  ["hostOnly", "Only host can react"],
  ["chatInRecording", "Include chat in recording"],
];

function Toggle({ label, on, words = ["On", "Off"], onChange }) {
  return (
    <div className={css.row}>
      <span>{label}</span>
      <button type="button" role="switch" aria-checked={on} aria-label={label} className={`btn small ${on ? "active" : ""}`} onClick={() => onChange(!on)}>{on ? words[0] : words[1]}</button>
    </div>
  );
}

/** Host only. The native <dialog> gives Escape to close and keeps the keyboard focus inside. */
export default function ReactionSettings({ settings, onChange, onBlock, onClose }) {
  const dialogRef = useRef(null);
  const [saved, setSaved] = useState(0); // number of changes, so every change shows the message again
  useEffect(() => {
    dialogRef.current.showModal();
  }, []);
  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(0), 2000);
    return () => clearTimeout(timer);
  }, [saved]);

  const change = (apply) => {
    apply();
    setSaved((n) => n + 1);
  };
  const close = () => dialogRef.current.close();

  return (
    <dialog
      ref={dialogRef}
      className={`${css.popup} sheet`}
      aria-labelledby="reaction-settings-title"
      onClose={onClose}
      onPointerDown={(e) => e.target === dialogRef.current && close()} // the dimmed area belongs to the dialog itself
    >
      <div className={css.body}>
        <header className={`${css.header} sheet-header`}>
          <h2 id="reaction-settings-title">Reaction settings</h2>
          <span className={css.saved} role="status">{saved > 0 && "Saved"}</span>
          <button className="btn small" type="button" aria-label="Close reaction settings" onClick={close}>X</button>
        </header>
        {TOGGLES.map(([key, label]) => (
          <Toggle key={key} label={label} on={settings[key]} onChange={(on) => change(() => onChange({ [key]: on }))} />
        ))}
        <h3>Participants</h3>
        {settings.people.length === 0 && <p className="hint">No participants in the room yet.</p>}
        {settings.people.map(({ id, name, isBlocked }) => (
          <Toggle key={id} label={name} on={!isBlocked} words={["Allowed", "Blocked"]} onChange={(on) => change(() => onBlock(id, !on))} />
        ))}
      </div>
    </dialog>
  );
}
