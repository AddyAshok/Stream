const SHOWN_MS = 8000;
const MAX_SHOWN = 3;
export const recent = (messages) => messages.filter((m) => Date.now() - Date.parse(m.time) < SHOWN_MS).slice(-MAX_SHOWN);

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

const PLACES = { "9:16": { right: 1040, width: 620, size: 34, low: 1740 }, "16:9": { right: 1880, width: 620, size: 28, low: 1000 } };

/** The newest messages at the bottom right of a recording's canvas, after everything else. Units: full recording size. */
export function drawRecordedChat(ctx, messages, format = "9:16") {
  const { right, width, size, low } = PLACES[format];
  let bottom = low;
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
