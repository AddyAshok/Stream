import { useEffect, useState } from "react";
import ChatPanel from "./ChatPanel.jsx";
import NotesPanel from "./NotesPanel.jsx";

/** Chat, People aur Notes tabs. Panels mounted rehte hain taaki adhura message na khoye. */
export default function Sidebar({ isHost, roomId, messages, canSend, onSend, count, people }) {
  const [tab, setTab] = useState("chat");
  const [seen, setSeen] = useState(0);
  const unread = tab === "chat" ? 0 : messages.length - seen;

  useEffect(() => {
    if (tab === "chat") setSeen(messages.length);
  }, [tab, messages.length]);

  const tabs = [
    { id: "chat", label: unread ? `Chat (${unread} new)` : "Chat", panel: <ChatPanel messages={messages} canSend={canSend} onSend={onSend} /> },
    { id: "people", label: count ? `People (${count})` : "People", panel: people },
    // Notes sirf interviewer ko milte hain.
    ...(isHost ? [{ id: "notes", label: "Notes", panel: <NotesPanel roomId={roomId} /> }] : []),
  ];

  // On phones the panel is below the videos, so bring it into view. On laptops nothing moves.
  function openTab(e, id) {
    setTab(id);
    e.currentTarget.closest(".sidebar").scrollIntoView({ block: "end", behavior: "smooth" });
  }

  // Tabs ke beech arrow keys se jao.
  function handleKeyDown(e) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    const index = tabs.findIndex((t) => t.id === tab);
    const next = tabs[(index + step + tabs.length) % tabs.length].id;
    setTab(next);
    document.getElementById(`tab-${next}`).focus();
  }

  return (
    <aside className="sidebar">
      <div className="tabs" role="tablist" aria-label="Sidebar" onKeyDown={handleKeyDown}>
        {tabs.map(({ id, label }) => (
          <button
            key={id}
            id={`tab-${id}`}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            tabIndex={tab === id ? 0 : -1}
            onClick={(e) => openTab(e, id)}
          >
            {label}
          </button>
        ))}
      </div>
      {tabs.map(({ id, panel }) => (
        <div key={id} className="panel" id={`panel-${id}`} role="tabpanel" aria-labelledby={`tab-${id}`} hidden={tab !== id}>
          {panel}
        </div>
      ))}
    </aside>
  );
}
