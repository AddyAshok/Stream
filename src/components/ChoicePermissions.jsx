import { useState } from "react";

/** Host only: who may use something, with a switch per person. css: needs section and people. */
export default function ChoicePermissions({ title, people, onAllow, onAllowAll, css, children }) {
  const [said, setSaid] = useState(""); // for screen readers
  const allowAll = (isOn) => () => {
    onAllowAll(isOn);
    setSaid(isOn ? "Everyone is allowed" : "Everyone is blocked");
  };
  return (
    <section className={css.section} aria-label={title}>
      <h3>{title}</h3>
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
              onAllow(id, !isAllowed);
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
      {children}
      <p className="sr-only" aria-live="polite">{said}</p>
    </section>
  );
}
