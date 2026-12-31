import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { EMOJIS, onReaction } from "./reactions.js";
import { playSound, unlockSound } from "./sound.js";
import css from "./ChatModes.module.css";

const FLOAT_MS = 3500;
const MAX_FLOATING = 40;
const MODES = [["react", "React"], ["chat", "Chat"]];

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
 */
export default function ChatModes({ canSend, onReact, onChat, volume }) {
  const [mode, setMode] = useState("chat");
  const [floating, setFloating] = useState([]);
  const [room, setRoom] = useState(null);
  const rootRef = useRef(null);
  const layerRef = useRef(null);
  const nextId = useRef(0);
  const latestVolume = useRef(volume);
  latestVolume.current = volume;

  useEffect(() => {
    setRoom(rootRef.current.closest(".room-body")); // not .room: useStageHeight.js counts its children as bars
    const events = ["pointerdown", "click", "keydown"]; // iPhones accept only "click"
    events.forEach((name) => window.addEventListener(name, unlockSound));
    const timers = new Set();
    const stop = onReaction((reaction) => {
      const id = nextId.current++;
      setFloating((list) => [...list, { ...reaction, id, style: startPlace() }].slice(-MAX_FLOATING));
      playSound(reaction.emoji, latestVolume.current);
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
    <div className={css.modes} ref={rootRef}>
      <div className={css.switch} role="group" aria-label="What an emoji does">
        {MODES.map(([id, label]) => (
          <button key={id} type="button" className={`btn small ${mode === id ? "active" : ""}`} aria-pressed={mode === id} onClick={() => setMode(id)}>{label}</button>
        ))}
      </div>
      <div className={css.bar} role="group" aria-label={mode === "react" ? "Send a reaction" : "Send an emoji in the chat"}>
        {Object.entries(EMOJIS).map(([emoji, { label }]) => (
          <button key={emoji} type="button" className={css.emoji} aria-label={label} title={label} disabled={!canSend} onClick={() => (mode === "react" ? onReact : onChat)(emoji)}>{emoji}</button>
        ))}
      </div>
      {room && createPortal(
        <div className={css.layer} ref={layerRef} popover="manual" aria-hidden="true">
          {floating.map(({ id, emoji, name, style }) => (
            <span key={id} className={css.floating} style={style}>{emoji}<small>{name}</small></span>
          ))}
        </div>,
        room,
      )}
    </div>
  );
}
