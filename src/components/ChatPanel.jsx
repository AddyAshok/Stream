import { useEffect, useRef, useState } from "react";
import { MAX_CHAT_LENGTH } from "../config.js";
import { STR } from "../strings.js";

const formatTime = (time) =>
  new Date(time).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

export default function ChatPanel({ messages, canSend, onSend, modes }) {
  const [text, setText] = useState("");
  const listRef = useRef(null);

  // Scroll down when a new message arrives.
  useEffect(() => {
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages]);

  // The input is inside a form, so Enter also ends up here.
  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || !canSend) return;
    onSend(trimmed);
    setText("");
  }

  return (
    <div className="chat">
      {modes}
      <div className="chat-list" ref={listRef} role="log" aria-label={STR.chatPanel.chatMessages} tabIndex={0}>
        {messages.length === 0 && <p className="hint">{STR.chatPanel.noMessagesYet}</p>}
        {messages.map((m) => (
          <div key={m.id} className={`message ${m.mine ? "mine" : ""}`}>
            <span className="message-meta">{m.mine ? STR.chatPanel.you : m.name} · {formatTime(m.time)}</span>
            {/* React inserts {m.text} as text content, so HTML never runs (XSS safe). */}
            <p>{m.text}</p>
          </div>
        ))}
      </div>
      <form className="chat-form" onSubmit={handleSubmit}>
        <input
          aria-label={STR.chatPanel.typeAMessage}
          placeholder={canSend ? STR.chatPanel.typeAMessage : STR.chatPanel.chatOpensOnceConnected}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={MAX_CHAT_LENGTH}
          autoComplete="off"
        />
        <button className="btn primary" type="submit" disabled={!canSend || !text.trim()}>{STR.chatPanel.send}</button>
      </form>
    </div>
  );
}
