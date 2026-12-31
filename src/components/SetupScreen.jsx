import { useState } from "react";

/** Naam poochne wala form: interviewer (room banao) aur candidate (join) dono ke liye. */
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
        <p className="app-title">Video Interview</p>
        <h1>{heading}</h1>
        {notice && <p className="notice" role="alert">{notice}</p>}
        <label htmlFor="name">Your name</label>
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
        <p className="hint">{hint}</p>
        {onLogout && <a className="btn link-button" href="?edit=list">Video editor</a>}
        {onLogout && <button className="btn" type="button" onClick={onLogout}>Logout</button>}
      </form>
    </main>
  );
}
