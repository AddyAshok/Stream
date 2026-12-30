import { useState } from "react";
import { HOST_PASSWORD } from "../config.js";

/** Host ka password gate. Sirf basic rok hai, asli security nahi (config.js dekho). */
export default function LoginScreen({ onLogin }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    if (password === HOST_PASSWORD) return onLogin();
    setError("Password galat hai. Dobara try karo.");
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
        <button className="btn primary" type="submit">Login karo</button>
        <p className="hint">Candidate ho? Interviewer ka bheja hua link kholo, password nahi chahiye.</p>
      </form>
    </main>
  );
}
