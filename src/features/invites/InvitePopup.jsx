import { useEffect, useRef, useState } from "react";
import { copyText } from "../../lib/utils.js";
import { cleanEmail, cleanPhone, emailUrl, whatsappUrl } from "./links.js";
import { CHANNELS, MODES } from "./rules.js";
import css from "./invites.module.css";

const formatTime = (time) => new Date(time).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

/** One field and a link that opens the other app. Nothing typed here is saved or sent to anyone. */
function ShareField({ label, hint, action, clean, problem, urlFor, link, onShare, ...input }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const address = clean(value);

  function handleClick(e) {
    if (address === null || !link) {
      e.preventDefault();
      if (link) setError(problem);
      return;
    }
    onShare();
  }
  return (
    <div className={css.share}>
      <label>
        {label} <span className="hint">{hint}</span>
        <input
          {...input}
          value={value}
          autoComplete="off"
          maxLength={100}
          aria-invalid={Boolean(error)}
          onChange={(e) => {
            setValue(e.target.value);
            setError("");
          }}
        />
      </label>
      {/* A real link, so the browser never blocks it as a pop-up. */}
      <a className="btn" role="button" href={address === null || !link ? "#" : urlFor(address, link)} target="_blank" rel="noopener noreferrer" aria-disabled={!link} onClick={handleClick}>{action}</a>
      {error && <p className="error-text" role="alert">{error}</p>}
    </div>
  );
}

function Permissions({ settings, onMode, onAllow }) {
  const [said, setSaid] = useState(""); // for screen readers
  return (
    <fieldset className={css.section}>
      <legend>Invite permissions</legend>
      {Object.entries(MODES).map(([id, label]) => (
        <label key={id} className="check"><input type="radio" name="invite-mode" checked={settings.mode === id} onChange={() => onMode(id)} />{label}</label>
      ))}
      {settings.mode === "selected" && (
        <div className={css.people} role="group" aria-label="Participants who can invite">
          {settings.people.length === 0 && <p className="hint">No participants in the room yet.</p>}
          {settings.people.map(({ id, name, isAllowed }) => (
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
      )}
      <p className="sr-only" role="status">{said}</p>
    </fieldset>
  );
}

function Activity({ list }) {
  return (
    <section className={css.section} aria-label="Invite activity">
      <h3>Invite activity</h3>
      {list.length === 0 && <p className="hint">No invites sent in this call yet.</p>}
      <ul className={css.activity}>
        {list.map(({ id, name, channel, time }) => <li key={id}><span>{name}</span> <span className="hint">{CHANNELS[channel]}, {formatTime(time)}</span></li>)}
      </ul>
    </section>
  );
}

/**
 * The same popup for the host and allowed participants; only the host gets `settings`.
 * link: "" until the host's app has allowed it.
 */
export default function InvitePopup({ link, settings, onShare, onMode, onAllow, onClose }) {
  const dialogRef = useRef(null);
  const [copied, setCopied] = useState("");
  useEffect(() => {
    dialogRef.current.showModal(); // keeps the keyboard inside, and Escape closes it
  }, []);
  const close = () => dialogRef.current.close();

  return (
    <dialog ref={dialogRef} className={`${css.popup} sheet`} aria-labelledby="invite-title" onClose={onClose} onPointerDown={(e) => e.target === dialogRef.current && close()}>
      <div className={css.body}>
        <header className={`${css.header} sheet-header`}>
          <h2 id="invite-title">Invite people</h2>
          <button className="btn small" type="button" aria-label="Close invite" onClick={close}>X</button>
        </header>
        <p className={css.consent}>Send only to people who agreed to join this interview.</p>
        <button
          className="btn primary"
          type="button"
          disabled={!link}
          onClick={async () => setCopied((await copyText(link)) ? "Link copied." : `Copy this link: ${link}`)}
        >
          Copy link
        </button>
        <p className={css.copied} role="status">{copied}</p>
        <ShareField label="Phone number" hint="(optional, with country code)" action="Share on WhatsApp" type="tel" inputMode="tel" placeholder="+91 98765 43210" clean={cleanPhone} problem="Enter the full number with the country code." urlFor={whatsappUrl} link={link} onShare={() => onShare("whatsapp")} />
        <ShareField label="Email address" hint="(optional)" action="Send by email" type="text" inputMode="email" placeholder="name@example.com" clean={cleanEmail} problem="Enter one full email address." urlFor={emailUrl} link={link} onShare={() => onShare("email")} />
        <p className="hint">You press Send in WhatsApp or your email app. Whoever opens the link asks to join, and the interviewer lets them in.</p>
        {settings && <Permissions settings={settings} onMode={onMode} onAllow={onAllow} />}
        {settings && <Activity list={settings.activity} />}
      </div>
    </dialog>
  );
}
