import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { isPhoneLayout } from "../mobile/useScreen.js";
import { RecordedChat } from "./chatInRecording.jsx";
import { chatText, EMOJIS, MIN_GAP_MS, onReaction } from "./reactions.js";
import ReactionSettings from "./ReactionSettings.jsx";
import { loadSounds, playSound, unlockSound } from "./sound.js";
import css from "./ChatModes.module.css";

const FLOAT_MS = 3500;
const MAX_FLOATING = 40;
const MAX_FLOATING_PHONE = 12;
const MODES = [["react", "React"], ["chat", "Chat"]];

const SettingsIcon = () => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5" /></svg>;

/** Where a new emoji starts and how far it rises: over the videos, or the whole window in full screen. */
function startPlace() {
  const full = document.fullscreenElement?.closest(".tile") || document.querySelector(".tile.covering");
  const box = (full || document.querySelector(".stage")).getBoundingClientRect();
  let top = Math.max(0, box.top);
  let bottom = Math.min(window.innerHeight, box.bottom);
  if (bottom - top < 150) [top, bottom] = [0, window.innerHeight * 0.8]; // a phone scrolled down to the chat
  return { left: box.left + box.width * (0.12 + Math.random() * 0.76), top: bottom - 70, "--rise": `${-Math.max(60, (bottom - top) * 0.7)}px` };
}

/**
 * The React and Chat modes at the top of the Chat tab, and the emojis floating over the videos.
 * The floating layer is outside .stage, so it does not get into recordings.
 * volume: 0 to 1, how loud reactions are for me.
 * allowed: { floating, chat, settings }, from rules.js on the host's side. Only the host gets settings.
 * extraButton: the host's Specials button, or nothing.
 * isRecording: nobody sees or hears floating reactions. recordedChat: messages to show in a 16:9 recording.
 */
export default function ChatModes({ canSend, onReact, onChat, volume, allowed, isRecording, recordedChat, onSettings, onBlock, extraButton, asked }) {
  const [mode, setMode] = useState("chat");
  // Phones: the React and Chat buttons of the control bar choose the mode.
  useEffect(() => {
    if (asked) setMode(asked.mode);
  }, [asked]);
  const [floating, setFloating] = useState([]);
  const [room, setRoom] = useState(null);
  const rootRef = useRef(null);
  const layerRef = useRef(null);
  const nextId = useRef(0);
  const [isOpen, setIsOpen] = useState(false);
  const lastSent = useRef(0);
  const latest = useRef({});
  latest.current = { volume, isRecording };

  const isOff = !(mode === "react" ? allowed.floating : allowed.chat);
  const note = mode === "react" && isRecording && !isOff ? "Reactions are paused while recording." : isOff && (mode === "react" ? "Floating reactions are off." : "Emoji in chat is off.");

  function send(emoji) {
    if (performance.now() - lastSent.current < MIN_GAP_MS) return;
    lastSent.current = performance.now();
    if (mode === "react") onReact(emoji);
    else onChat(chatText(emoji));
  }

  // Off for everyone, or a recording started: also remove what is floating now.
  const isCleared = isRecording || allowed.isFloatingOff;
  useEffect(() => {
    if (isCleared) setFloating([]);
  }, [isCleared]);

  useEffect(() => {
    loadSounds();
    setRoom(rootRef.current.closest(".room-body")); // not .room: useStageHeight.js counts its children as bars
    const events = ["pointerdown", "click", "keydown"]; // iPhones accept only "click"
    events.forEach((name) => window.addEventListener(name, unlockSound));
    const timers = new Set();
    const stop = onReaction((reaction) => {
      if (latest.current.isRecording) return;
      const id = nextId.current++;
      setFloating((list) => [...list, { ...reaction, id, style: startPlace() }].slice(isPhoneLayout() ? -MAX_FLOATING_PHONE : -MAX_FLOATING));
      playSound(reaction.emoji, latest.current.volume);
      const timer = setTimeout(() => {
        timers.delete(timer);
        setFloating((list) => list.filter((f) => f.id !== id));
      }, FLOAT_MS);
      timers.add(timer);
    });
    return () => {
      stop();
      timers.forEach(clearTimeout);
      events.forEach((name) => window.removeEventListener(name, unlockSound));
    };
  }, []);

  // A popover lies above everything, also above a tile in full screen. It must open after it.
  useEffect(() => {
    const layer = layerRef.current;
    if (!layer?.showPopover) return;
    const raise = () => {
      if (layer.matches(":popover-open")) layer.hidePopover();
      layer.showPopover();
    };
    raise();
    document.addEventListener("fullscreenchange", raise);
    return () => document.removeEventListener("fullscreenchange", raise);
  }, [room]);

  return (
    <div className={css.modes} ref={rootRef} data-mode={mode}>
      <div className={css.switch} role="group" aria-label="What an emoji does">
        {MODES.map(([id, label]) => (
          <button key={id} type="button" className={`btn small ${mode === id ? "active" : ""}`} aria-pressed={mode === id} onClick={() => setMode(id)}>{label}</button>
        ))}
        {allowed.settings && <button type="button" className="btn small" aria-label="Reaction settings" title="Reaction settings" onClick={() => setIsOpen(true)}><SettingsIcon /></button>}
        {extraButton}
      </div>
      <div className={css.bar} role="group" aria-label={mode === "react" ? "Send a reaction" : "Send an emoji in the chat"}>
        {Object.entries(EMOJIS).map(([emoji, { label }]) => (
          <button key={emoji} type="button" className={css.emoji} aria-label={label} title={label} disabled={!canSend || Boolean(note)} onClick={() => send(emoji)}>{emoji}</button>
        ))}
      </div>
      {note && <p className={css.note} role="status">{note}</p>}
      {isOpen && allowed.settings && <ReactionSettings settings={allowed.settings} onChange={onSettings} onBlock={onBlock} onClose={() => setIsOpen(false)} />}
      {recordedChat && <RecordedChat messages={recordedChat} />}
      {room && createPortal(
        <div className={css.layer} ref={layerRef} popover="manual" aria-hidden="true">
          {floating.map(({ id, emoji, name, style }) => (
            <span key={id} className={css.floating} style={style}>{emoji}<small>{EMOJIS[emoji].label} · {name}</small></span>
          ))}
        </div>,
        room,
      )}
    </div>
  );
}
