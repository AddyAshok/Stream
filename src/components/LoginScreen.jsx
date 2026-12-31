import { useState } from "react";
import { HOST_PASSWORD } from "../config.js";
import { STR } from "../strings.js";

/** Password gate for the host. A basic barrier only, not real security (see config.js). */
export default function LoginScreen({ onLogin }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    if (password === HOST_PASSWORD) return onLogin();
    setError(STR.loginScreen.wrongPasswordPleaseTryAgain);
    setPassword("");
  }

  return (
    <main className="setup">
      <form className="setup-card" onSubmit={handleSubmit}>
        <p className="app-title">{STR.common.videoInterview}</p>
        <h1>{STR.loginScreen.hostLogin}</h1>
        <label htmlFor="password">{STR.loginScreen.password}</label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          aria-invalid={Boolean(error)}
          aria-describedby="login-error"
          autoFocus
          required
        />
        <p id="login-error" className="error-text" role="alert">{error}</p>
        <button className="btn primary" type="submit">{STR.loginScreen.logIn}</button>
        <p className="hint">{STR.loginScreen.areYouACandidateOpen}</p>
      </form>
    </main>
  );
}
