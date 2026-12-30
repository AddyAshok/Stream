import { useEffect, useRef, useState } from "react";
import { MAX_CHAT_LENGTH } from "../lib/config.js";

const formatTime = (time) =>
  new Date(time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export default function ChatPanel({ messages, canSend, onSend }) {
  const [text, setText] = useState("");
  const listRef = useRef(null);

  // Naya message aate hi neeche scroll karo.
  useEffect(() => {
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages]);

  // Input form ke andar hai, isliye Enter dabane par bhi yahi chalta hai.
  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || !canSend) return;
    onSend(trimmed);
    setText("");
  }

  return (
    <div className="chat">
      <div className="chat-list" ref={listRef} role="log" aria-label="Chat messages" tabIndex={0}>
        {messages.length === 0 && <p className="hint">Abhi koi message nahi hai.</p>}
        {messages.map((m) => (
          <div key={m.id} className={`message ${m.mine ? "mine" : ""}`}>
            <span className="message-meta">{m.mine ? "Aap" : m.name} · {formatTime(m.time)}</span>
            {/* {m.text} ko React textContent ki tarah daalta hai, HTML run nahi hota (XSS safe). */}
            <p>{m.text}</p>
          </div>
        ))}
      </div>
      <form className="chat-form" onSubmit={handleSubmit}>
        <input
          aria-label="Message likho"
          placeholder={canSend ? "Message likho" : "Connect hone par chat chalegi"}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={MAX_CHAT_LENGTH}
          autoComplete="off"
        />
        <button className="btn primary" type="submit" disabled={!canSend || !text.trim()}>Bhejo</button>
      </form>
    </div>
  );
}
