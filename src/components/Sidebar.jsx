import { useEffect, useState } from "react";
import ChatPanel from "./ChatPanel.jsx";
import NotesPanel from "./NotesPanel.jsx";
import { STR } from "../strings.js";

/** Chat, People and Notes tabs. Panels stay mounted, so a half-typed message is not lost. */
// Phones (isSheet): a sheet from the bottom, opened by the Chat and React buttons.
export default function Sidebar({ isHost, roomId, messages, canSend, onSend, chatModes, count, people, isSheet, isOpen, onClose, onUnread }) {
  const [tab, setTab] = useState("chat");
  const [seen, setSeen] = useState(0);
  const isChatSeen = tab === "chat" && (!isSheet || isOpen);
  const unread = isChatSeen ? 0 : messages.length - seen;

  useEffect(() => {
    if (isChatSeen) setSeen(messages.length);
  }, [isChatSeen, messages.length]);
  useEffect(() => onUnread(unread), [unread]);
  useEffect(() => {
    if (isSheet && isOpen) setTab("chat");
  }, [isSheet, isOpen]);

  const tabs = [
    { id: "chat", label: unread ? STR.sidebar.chatNew(unread) : STR.sidebar.chat, panel: <ChatPanel messages={messages} canSend={canSend} onSend={onSend} modes={chatModes} /> },
    { id: "people", label: count ? STR.sidebar.people(count) : STR.sidebar.people2, panel: people },
    // Only the interviewer gets notes.
    ...(isHost ? [{ id: "notes", label: STR.sidebar.notes, panel: <NotesPanel roomId={roomId} /> }] : []),
  ];

  // On phones the panel is below the videos, so bring it into view. On laptops nothing moves.
  function openTab(e, id) {
    setTab(id);
    if (!isSheet) e.currentTarget.closest(".sidebar").scrollIntoView({ block: "end", behavior: "smooth" });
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
    <aside className={`sidebar ${isSheet ? "as-sheet" : ""} ${isSheet && isOpen ? "open" : ""}`}>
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
        {isSheet && <button className="sheet-close" type="button" aria-label="Close" onClick={onClose}>X</button>}
      </div>
      {tabs.map(({ id, panel }) => (
        <div key={id} className="panel" id={`panel-${id}`} role="tabpanel" aria-labelledby={`tab-${id}`} hidden={tab !== id}>
          {panel}
        </div>
      ))}
    </aside>
  );
}
