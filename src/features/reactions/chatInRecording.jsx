import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import css from "./ChatModes.module.css";

const SHOWN_MS = 8000;
const MAX_SHOWN = 3;
const recent = (messages) => messages.filter((m) => Date.now() - Date.parse(m.time) < SHOWN_MS).slice(-MAX_SHOWN);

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

function wrap(ctx, text, width, maxLines) {
  const lines = [""];
  for (const char of text.replace(/\s+/g, " ")) {
    if (ctx.measureText(lines.at(-1) + char).width <= width) lines[lines.length - 1] += char;
    else if (lines.length === maxLines) {
      lines[lines.length - 1] = `${lines.at(-1).slice(0, -1)}…`;
      break;
    } else {
      // Break at the last space of the line, if there is one.
      const line = lines.at(-1);
      const space = line.lastIndexOf(" ");
      if (space > 0) lines[lines.length - 1] = line.slice(0, space);
      lines.push((space > 0 ? line.slice(space + 1) : "") + char);
    }
  }
  return lines;
}

/** 9:16: the same on the reel's canvas, after everything else is drawn. Units: 1080 x 1920. */
export function drawRecordedChat(ctx, messages) {
  const [right, width, size] = [1040, 620, 34];
  let bottom = 1740;
  ctx.save();
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  for (const m of recent(messages).reverse()) {
    const lines = wrap(ctx, `${m.name}: ${m.text}`, width - 40, 3);
    const w = Math.max(...lines.map((line) => ctx.measureText(line).width)) + 40;
    const h = lines.length * size * 1.3 + 24;
    ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
    ctx.beginPath();
    ctx.roundRect(right - w, bottom - h, w, h, 16);
    ctx.fill();
    ctx.fillStyle = "#fff";
    lines.forEach((line, i) => ctx.fillText(line, right - w + 20, bottom - h + 12 + size * 1.3 * (i + 0.5)));
    bottom -= h + 12;
  }
  ctx.restore();
}
