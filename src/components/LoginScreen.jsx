import { useState } from "react";
import { HOST_PASSWORD } from "../config.js";

/** Host ka password gate. Sirf basic rok hai, asli security nahi (config.js dekho). */
export default function LoginScreen({ onLogin }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    if (password === HOST_PASSWORD) return onLogin();
    setError("Wrong password. Please try again.");
    setPassword("");
  }

  return (
    <main className="setup">
      <form className="setup-card" onSubmit={handleSubmit}>
        <p className="app-title">Video Interview</p>
        <h1>Host login</h1>
        <label htmlFor="password">Password</label>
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
        <button className="btn primary" type="submit">Log in</button>
        <p className="hint">Are you a candidate? Open the link your interviewer sent you. No password needed.</p>
      </form>
    </main>
  );
}
