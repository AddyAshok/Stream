import { useState } from "react";
import RecordClass from "../features/class-recording/index.jsx";
import { STR } from "../strings.js";

/** Form that asks for a name, for the interviewer (create a room) and the candidate (join). */
export default function SetupScreen({ heading, hint, buttonText, notice, defaultName, onSubmit, onLogout }) {
  const [name, setName] = useState(defaultName);
  const trimmed = name.trim();

  function handleSubmit(e) {
    e.preventDefault();
    if (trimmed) onSubmit(trimmed);
  }

  return (
    <main className="setup">
      <form className="setup-card" onSubmit={handleSubmit}>
        <p className="app-title">{STR.common.videoInterview}</p>
        <h1>{heading}</h1>
        {notice && <p className="notice" role="alert">{notice}</p>}
        <label htmlFor="name">{STR.common.yourName}</label>
        <input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          autoComplete="name"
          autoFocus
          required
        />
        <button className="btn primary" type="submit" disabled={!trimmed}>{buttonText}</button>
        <RecordClass />
        <p className="hint">{hint}</p>
        {onLogout && <a className="btn link-button" href="?edit=list">{STR.common.videoEditor}</a>}
        {onLogout && <button className="btn" type="button" onClick={onLogout}>{STR.setupScreen.logout}</button>}
      </form>
    </main>
  );
}
