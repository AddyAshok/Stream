import { useEffect, useState } from "react";
import ChatPanel from "./ChatPanel.jsx";
import NotesPanel from "./NotesPanel.jsx";

/** Chat aur Notes tabs. Dono panels mounted rehte hain taaki adhura message na khoye. */
export default function Sidebar({ isHost, roomId, messages, canSend, onSend }) {
  const [tab, setTab] = useState("chat");
  const [seen, setSeen] = useState(0);
  const unread = tab === "chat" ? 0 : messages.length - seen;

  useEffect(() => {
    if (tab === "chat") setSeen(messages.length);
  }, [tab, messages.length]);

  const tabs = isHost ? ["chat", "notes"] : ["chat"];
  const labels = { chat: unread ? `Chat (${unread} naye)` : "Chat", notes: "Notes" };

  // Tabs ke beech arrow keys se jao.
  function handleKeyDown(e) {
    if (!isHost || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    const next = tab === "chat" ? "notes" : "chat";
    setTab(next);
    document.getElementById(`tab-${next}`).focus();
  }

  return (
    <aside className="sidebar">
      <div className="tabs" role="tablist" aria-label="Sidebar" onKeyDown={handleKeyDown}>
        {tabs.map((id) => (
          <button
            key={id}
            id={`tab-${id}`}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
          >
            {labels[id]}
          </button>
        ))}
      </div>
      <div className="panel" id="panel-chat" role="tabpanel" aria-labelledby="tab-chat" hidden={tab !== "chat"}>
        <ChatPanel messages={messages} canSend={canSend} onSend={onSend} />
      </div>
      {isHost && (
        <div className="panel" id="panel-notes" role="tabpanel" aria-labelledby="tab-notes" hidden={tab !== "notes"}>
          <NotesPanel roomId={roomId} />
        </div>
      )}
    </aside>
  );
}
