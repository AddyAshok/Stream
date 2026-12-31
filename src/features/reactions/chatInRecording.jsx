import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { recent } from "./chatDrawing.js";
import css from "./ChatModes.module.css";

/** 16:9: the newest chat messages inside the recorded area, bottom right, away from the names. */
export function RecordedChat({ messages }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 500);
    return () => clearInterval(timer);
  }, []);
  const stage = document.querySelector(".stage");
  if (!stage) return null;
  return createPortal(
    <div className={css.recorded} aria-hidden="true">
      {recent(messages).map((m) => <p key={m.id}><b>{m.name}</b> {m.text}</p>)}
    </div>,
    stage,
  );
}
