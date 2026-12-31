import { useEffect, useState } from "react";
import ChatPanel from "./ChatPanel.jsx";
import NotesPanel from "./NotesPanel.jsx";
import { STR } from "../strings.js";

/** Chat, People and Notes tabs. Panels stay mounted, so a half-typed message is not lost. */
export default function Sidebar({ isHost, roomId, messages, canSend, onSend, chatModes, count, people }) {
  const [tab, setTab] = useState("chat");
  const [seen, setSeen] = useState(0);
  const unread = tab === "chat" ? 0 : messages.length - seen;

  useEffect(() => {
    if (tab === "chat") setSeen(messages.length);
  }, [tab, messages.length]);

  const tabs = [
    { id: "chat", label: unread ? STR.sidebar.chatNew(unread) : STR.sidebar.chat, panel: <ChatPanel messages={messages} canSend={canSend} onSend={onSend} modes={chatModes} /> },
    { id: "people", label: count ? STR.sidebar.people(count) : STR.sidebar.people2, panel: people },
    // Only the interviewer gets notes.
    ...(isHost ? [{ id: "notes", label: STR.sidebar.notes, panel: <NotesPanel roomId={roomId} /> }] : []),
  ];

  // On phones the panel is below the videos, so bring it into view. On laptops nothing moves.
  function openTab(e, id) {
    setTab(id);
    e.currentTarget.closest(".sidebar").scrollIntoView({ block: "end", behavior: "smooth" });
  }

  // Arrow keys move between the tabs.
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
      <div className="tabs" role="tablist" aria-label={STR.sidebar.sidebar} onKeyDown={handleKeyDown}>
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
