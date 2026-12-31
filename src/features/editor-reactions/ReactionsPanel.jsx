import { useRef, useState } from "react";
import { formatTime } from "../../editor/engine/time.js";
import { EMOJIS, LIMITS, MAX_REACTIONS, STYLES } from "./catalog.js";
import { DRAG_TYPE } from "./ReactionsTrack.jsx";
import { chatOf, suggestFrom } from "./suggest.js";
import { reactionKeys } from "./useReactions.js";
import css from "./reactions.module.css";

/** Moves the focus between the buttons of a group with the arrow keys; the other keys work as usual. */
function moveFocus(e, columns = 1) {
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[e.key];
  if (!step) return;
  const buttons = [...e.currentTarget.querySelectorAll("[data-stop]")];
  e.preventDefault();
  e.stopPropagation(); // the editor's arrows move the playhead
  buttons[buttons.indexOf(document.activeElement.closest("[data-stop]")) + step]?.focus();
}

function Palette({ emoji, onChoose }) {
  return (
    <div className={css.palette} role="group" aria-label="Emoji palette" onKeyDown={(e) => moveFocus(e, 7)}>
      {Object.entries(EMOJIS).map(([key, { label }]) => (
        <button
          key={key}
          data-stop
          type="button"
          draggable
          aria-label={label}
          title={label}
          aria-pressed={key === emoji}
          tabIndex={key === emoji ? 0 : -1}
          onClick={() => onChoose(key)}
          onDragStart={(e) => {
            e.dataTransfer.setData(DRAG_TYPE, key);
            e.dataTransfer.effectAllowed = "copy";
          }}
        >
          {key}
        </button>
      ))}
    </div>
  );
}

function Settings({ value, onChange }) {
  const slider = (key, label, step) => (
    <label className="field">
      <span>{label}</span>
      <span className="field-row"><input type="range" aria-label={label} min={LIMITS[key][0]} max={LIMITS[key][1]} step={step} value={value[key]} onChange={(e) => onChange({ [key]: Number(e.target.value) }, key)} /> {value[key]}</span>
    </label>
  );
  return (
    <>
      <label className="field">
        Style
        <select value={value.style} onChange={(e) => onChange({ style: e.target.value })}>
          {Object.entries(STYLES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      {slider("size", "Size (px)", 1)}
      {slider("duration", "Duration (seconds)", 0.1)}
      <label className="check"><input type="checkbox" checked={value.sound} onChange={(e) => onChange({ sound: e.target.checked })} />Sound</label>
    </>
  );
}

function Suggestions({ project, length, fps, reactions }) {
  const chat = chatOf(project);
  const [ideas, setIdeas] = useState(null);
  const drop = (id) => setIdeas((old) => old.filter((i) => i.id !== id));
  return (
    <>
      <button className="btn small" type="button" disabled={!chat.length} onClick={() => setIdeas(suggestFrom(chat, length))}>Suggest from chat</button>
      {!chat.length && <p className="hint">No chat was saved with this recording.</p>}
      {ideas?.length === 0 && <p className="hint">No more suggestions.</p>}
      {ideas?.length > 0 && (
        <ul className={css.list} aria-label="Suggestions from the chat">
          {ideas.map((idea) => (
            <li key={idea.id}>
              <span className={css.idea}>{idea.emoji} {formatTime(idea.time, fps)} “{idea.text}”</span>
              <button className="btn small" type="button" onClick={() => { reactions.add(idea); drop(idea.id); }}>Accept</button>
              <button className="btn small" type="button" onClick={() => drop(idea.id)}>Reject</button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** The Reactions tab: palette, settings of the selected (or the next) reaction, and the list. */
export default function ReactionsPanel({ reactions, project, player, length, fps }) {
  const { list, selected, defaults, message } = reactions;
  const listRef = useRef(null);

  function addAtPlayhead() {
    // At the very end nothing would be seen, so the last reaction ends with the video.
    const at = player.time > length - 0.2 ? Math.max(0, length - defaults.duration) : player.time;
    reactions.add({ ...defaults, time: Math.round(at * fps) / fps });
  }
  function remove(id) {
    reactions.remove(id);
    listRef.current.focus(); // so that Ctrl+Z still means the reactions
  }
  function show(r) {
    reactions.open(r.id);
    player.seek(r.time);
  }

  return (
    <div className={css.panel} ref={listRef} tabIndex={-1} onKeyDown={(e) => reactionKeys(e, reactions)}>
      <Palette emoji={defaults.emoji} onChoose={(emoji) => reactions.setDefaults((old) => ({ ...old, emoji }))} />
      <button className="btn small primary" type="button" disabled={!length} onClick={addAtPlayhead}>Add {defaults.emoji} at playhead</button>
      <p className="hint">{length ? "Or drag an emoji onto the Reactions track." : "Add a video to the timeline first."}</p>
      {message && <p className="error-text" role="alert">{message}</p>}
      <h3>{selected ? `${selected.emoji} ${EMOJIS[selected.emoji].label} at ${formatTime(selected.time, fps)}` : "Settings for new reactions"}</h3>
      <Settings
        value={selected || defaults}
        onChange={(change, key) => (selected ? reactions.patch(selected.id, change, key && `${key}-${selected.id}`) : reactions.setDefaults((old) => ({ ...old, ...change })))}
      />
      <h3>Reactions ({list.length}/{MAX_REACTIONS})</h3>
      <div className="chips">
        <button className="btn small" type="button" disabled={!reactions.canUndo} onClick={reactions.undo}>Undo reaction</button>
        <button className="btn small" type="button" disabled={!reactions.canRedo} onClick={reactions.redo}>Redo reaction</button>
      </div>
      <label className="check"><input type="checkbox" checked={reactions.hasPreviewSound} onChange={(e) => reactions.setHasPreviewSound(e.target.checked)} />Play sounds in the preview</label>
      {list.length === 0 && <p className="hint">No reactions yet.</p>}
      <ul className={css.list} aria-label="Reactions" onKeyDown={moveFocus}>
        {list.map((r) => (
          <li key={r.id} className={r.id === selected?.id ? css.current : ""}>
            <button data-stop type="button" className={css.name} aria-pressed={r.id === selected?.id} onClick={() => show(r)} onKeyDown={(e) => reactionKeys(e, reactions, { onRemove: () => remove(r.id) })}>
              {r.emoji} {EMOJIS[r.emoji].label} <span className="hint">{formatTime(r.time, fps)}{r.time >= length && ", after the end"}</span>
            </button>
            <button className="btn small" type="button" aria-label={`Remove ${EMOJIS[r.emoji].label} at ${formatTime(r.time, fps)}`} onClick={() => remove(r.id)}>Remove</button>
          </li>
        ))}
      </ul>
      <Suggestions project={project} length={length} fps={fps} reactions={reactions} />
    </div>
  );
}
