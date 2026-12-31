import { clamp } from "./time.js";

const easeOut = (p) => 1 - (1 - p) ** 3;
const bounce = (p) => (p < 0.6 ? easeOut(p / 0.6) * 1.18 : 1.18 - 0.18 * easeOut((p - 0.6) / 0.4));

/** Movement of the whole text while it appears (p from 0 to 1) or leaves. */
function motion(type, p, size) {
  const e = easeOut(p);
  if (type === "fade" || type === "words" || type === "typewriter") return { alpha: type === "fade" ? p : 1 };
  if (type === "slideUp") return { alpha: p, dy: (1 - e) * size * 1.4 };
  if (type === "slideLeft") return { alpha: p, dx: (1 - e) * size * 4 };
  if (type === "pop") return { alpha: Math.min(1, p * 2), scale: 0.6 + 0.4 * e };
  if (type === "bounce") return { alpha: Math.min(1, p * 3), scale: Math.max(0.01, bounce(p)) };
  if (type === "blur") return { alpha: p, blur: (1 - p) * size * 0.4 };
  return {};
}

function layout(ctx, words, maxWidth) {
  const space = ctx.measureText(" ").width;
  const lines = [[]];
  let x = 0;
  for (const word of words) {
    const width = ctx.measureText(word.text).width;
    if (word.isBreak || (x && x + width > maxWidth)) {
      lines.push([]);
      x = 0;
    }
    if (word.isBreak) continue;
    lines.at(-1).push({ ...word, x, width });
    x += width + space;
  }
  return lines.map((list) => ({ list, width: list.length ? list.at(-1).x + list.at(-1).width : 0 }));
}

function toWords(item) {
  const upper = (text) => (item.uppercase ? text.toUpperCase() : text);
  if (item.words?.length) return item.words.map((w) => ({ ...w, text: upper(w.text) }));
  return item.text.split("\n").flatMap((line, i) => [
    ...(i ? [{ text: "", isBreak: true }] : []),
    ...line.split(/ +/).map((text) => ({ text: upper(text) })),
  ]);
}

/** Draws text centred on (0, 0). local: seconds since the text appeared. */
export function drawText(ctx, item, width, unit, local) {
  const size = item.size * unit;
  const time = Math.max(0.01, Math.min(item.animTime, item.duration / 2));
  const inP = clamp(local / time, 0, 1);
  const outP = clamp((item.duration - local) / time, 0, 1);
  const moves = [inP < 1 ? motion(item.animIn, inP, size) : {}, outP < 1 && item.animOut !== "none" ? motion(item.animOut, outP, size) : {}];
  const total = { alpha: 1, dx: 0, dy: 0, scale: 1, blur: 0 };
  for (const m of moves) {
    total.alpha *= m.alpha ?? 1;
    total.dx += m.dx || 0;
    total.dy += m.dy || 0;
    total.scale *= m.scale ?? 1;
    total.blur += m.blur || 0;
  }
  ctx.save();
  ctx.globalAlpha *= total.alpha;
  ctx.translate(total.dx, total.dy);
  ctx.scale(total.scale, total.scale);
  if (total.blur && "filter" in ctx) ctx.filter = `blur(${total.blur}px)`;
  ctx.font = `${item.italic ? "italic " : ""}${item.weight} ${size}px "${item.font}", "Segoe UI Emoji", sans-serif`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.lineJoin = "round";
  const lines = layout(ctx, toWords(item), width);
  const lineHeight = size * 1.22;
  const top = -((lines.length - 1) * lineHeight) / 2;
  const widest = Math.max(...lines.map((l) => l.width));
  const left = { left: () => -width / 2, right: (l) => width / 2 - l.width, center: (l) => -l.width / 2 }[item.align];

  if (item.box) {
    const pad = size * 0.35;
    const x = { left: -width / 2, right: width / 2 - widest, center: -widest / 2 }[item.align] - pad;
    ctx.save();
    ctx.globalAlpha *= item.box / 100;
    ctx.fillStyle = item.boxColor;
    ctx.beginPath();
    ctx.roundRect(x, top - lineHeight / 2 - pad / 2, widest + pad * 2, lines.length * lineHeight + pad, size * 0.2);
    ctx.fill();
    ctx.restore();
  }

  const all = lines.reduce((n, l) => n + l.list.length, 0);
  const letters = lines.reduce((n, l) => n + l.list.reduce((m, w) => m + w.text.length + 1, 0), 0);
  let index = 0;
  let letter = 0;
  const reveal = item.animIn === "typewriter" ? (local / Math.min(item.duration * 0.6, Math.max(time, letters * 0.05))) * letters : Infinity;
  lines.forEach((line, row) => {
    const y = top + row * lineHeight;
    for (const word of line.list) {
      const appearAt = word.t ?? (index / all) * Math.min(item.duration * 0.6, all * 0.18);
      const wordP = item.animIn === "words" ? clamp((local - appearAt) / 0.15, 0, 1) : 1;
      const text = reveal === Infinity ? word.text : word.text.slice(0, Math.max(0, Math.floor(reveal - letter)));
      index += 1;
      letter += word.text.length + 1;
      if (!wordP || !text) continue;
      const isSpoken = item.highlight && word.t !== undefined && local >= word.t && local < word.t + word.d;
      ctx.save();
      ctx.globalAlpha *= wordP;
      ctx.translate(left(line) + word.x + word.width / 2, y);
      const grow = (isSpoken ? 1.08 : 1) * (0.7 + 0.3 * wordP);
      ctx.scale(grow, grow);
      if (item.shadow) Object.assign(ctx, { shadowColor: item.shadowColor, shadowBlur: (item.shadow / 100) * size * 0.6, shadowOffsetY: size * 0.04 });
      if (item.outlineWidth) {
        ctx.lineWidth = (item.outlineWidth / 100) * size * 2;
        ctx.strokeStyle = item.outlineColor;
        ctx.strokeText(text, -word.width / 2, 0);
        ctx.shadowColor = "transparent";
      }
      ctx.fillStyle = isSpoken ? item.highlight : item.color;
      ctx.fillText(text, -word.width / 2, 0);
      ctx.restore();
    }
  });
  ctx.restore();
}

export function drawShape(ctx, item, w, h) {
  const [x, y] = [-w / 2, -h / 2];
  ctx.fillStyle = item.fill;
  ctx.strokeStyle = item.fill;
  ctx.beginPath();
  if (item.shape === "rect") ctx.roundRect(x, y, w, h, (item.radius / 100) * Math.min(w, h));
  else if (item.shape === "circle") ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
  else if (item.shape === "triangle") [[0, y], [w / 2, h / 2], [x, h / 2]].forEach((p) => ctx.lineTo(...p));
  else if (item.shape === "star") {
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.2 : 0.5;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      ctx.lineTo(Math.cos(a) * r * w, Math.sin(a) * r * h);
    }
  } else {
    const thick = Math.max(2, h * 0.16);
    const head = item.shape === "arrow" ? Math.min(w / 2, h / 2) : 0;
    ctx.rect(x, -thick / 2, w - head, thick);
    if (head) [[w / 2 - head, -head], [w / 2, 0], [w / 2 - head, head]].forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
  }
  ctx.fill();
}
