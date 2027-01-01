import { BROWS, EYES, LIPS } from "./contours.js";
import { pointOf } from "./face.js";

/**
 * The drawings, in steps of the face (see face.js): on the face, x -0.5 and 0.5 are the outer eye corners,
 * y 0 the eyes, 0.75 the mouth, 1.35 the chin. On the head, y -0.65 is the top of the forehead.
 */
const TAU = Math.PI * 2;

function onFace(ctx, face, draw) {
  ctx.save();
  ctx.transform(face.x[0], face.x[1], face.y[0], face.y[1], face.origin[0], face.origin[1]);
  draw();
  ctx.restore();
}
/** Around the head: turns with it, but keeps its width when the face looks to the side. */
function onHead(ctx, face, draw) {
  const width = Math.hypot(...face.x) || 1;
  const [c, s] = [(face.x[0] / width) * face.size, (face.x[1] / width) * face.size];
  ctx.save();
  ctx.transform(c, s, -s, c, face.head[0], face.head[1]);
  draw();
  ctx.restore();
}

// ---- Shapes: paths around 0,0 with radius 1 ----

function shape(ctx, kind, x, y, r, turn = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(r, r);
  ctx.beginPath();
  if (kind === "heart") {
    ctx.moveTo(0, 0.95);
    ctx.bezierCurveTo(-1.5, 0, -1, -1.05, -0.45, -0.95);
    ctx.bezierCurveTo(-0.15, -0.9, 0, -0.65, 0, -0.45);
    ctx.bezierCurveTo(0, -0.65, 0.15, -0.9, 0.45, -0.95);
    ctx.bezierCurveTo(1, -1.05, 1.5, 0, 0, 0.95);
  } else if (kind === "circle") ctx.arc(0, 0, 1, 0, TAU);
  else {
    const [tips, inner] = kind === "spark" ? [4, 0.22] : [5, 0.48];
    for (let i = 0; i < tips * 2; i++) {
      const a = (i * Math.PI) / tips - Math.PI / 2;
      const d = i % 2 ? inner : 1;
      ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    }
  }
  ctx.closePath();
  ctx.restore();
}
function fill(ctx, color, line, width = 0.02) {
  ctx.fillStyle = color;
  ctx.fill();
  if (!line) return;
  ctx.strokeStyle = line;
  ctx.lineWidth = width;
  ctx.stroke();
}
function shade(ctx, x0, y0, x1, y1, ...colors) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
  return g;
}
function line(ctx, color, width, ...points) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.beginPath();
  points.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.stroke();
}
/** The same "random" numbers for the same i, so nothing jumps between pictures. */
const chance = (i) => {
  const v = Math.sin(i * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

// ---- Eyewear ----

const LENS = 0.345; // middle of an eye

function glasses(ctx, face, { color, width, lens, pane }) {
  onFace(ctx, face, () => {
    line(ctx, color, width, [-0.62, -0.06], [-0.8, -0.1]);
    line(ctx, color, width, [0.62, -0.06], [0.8, -0.1]);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(0, 0.02, 0.1, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    for (const side of [-1, 1]) {
      lens(side);
      ctx.save();
      ctx.clip();
      pane(side);
      ctx.restore();
      lens(side);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  });
}
const wash = (ctx, color) => {
  ctx.fillStyle = color;
  ctx.fillRect(-1, -1, 2, 2);
};
/** Light on the glass: it moves the other way when the head turns. */
function glint(ctx, side, yaw, strength) {
  const x = side * LENS - yaw * 0.45;
  ctx.fillStyle = `rgba(255,255,255,${strength})`;
  for (const [from, to] of [[-0.12, 0], [0.04, 0.08]]) {
    ctx.beginPath();
    [[from, 0.35], [to, 0.35], [to + 0.2, -0.35], [from + 0.2, -0.35]].forEach(([dx, y]) => ctx.lineTo(x + dx, y));
    ctx.fill();
  }
}

// ---- Headwear ----

function partyHat(ctx) {
  const cone = () => {
    ctx.beginPath();
    ctx.moveTo(-0.5, -0.62);
    ctx.quadraticCurveTo(0, -0.46, 0.5, -0.62);
    ctx.lineTo(0, -1.75);
    ctx.closePath();
  };
  cone();
  ctx.save();
  ctx.clip();
  wash(ctx, "#2bb3a3");
  ctx.fillStyle = shade(ctx, -0.5, 0, 0.5, 0, "#1c8f8a", "#3fd0b8", "#1a7f80");
  ctx.fillRect(-1, -2, 2, 2);
  for (let i = 0; i < 4; i++) line(ctx, i % 2 ? "#ffd25a" : "#ff6f91", 0.09, [-0.7, -0.72 - i * 0.28], [-0.2, -0.56 - i * 0.28], [0.15, -0.74 - i * 0.28], [0.7, -0.58 - i * 0.28]);
  ctx.restore();
  for (let i = 0; i < 9; i++) {
    shape(ctx, "circle", -0.48 + i * 0.12, -0.6 + Math.sin((i / 8) * Math.PI) * 0.08, 0.075);
    fill(ctx, i % 2 ? "#ffe9a8" : "#ffffff");
  }
  for (let i = 0; i < 9; i++) line(ctx, i % 2 ? "#ff6f91" : "#ffd25a", 0.05, [0, -1.75], [Math.cos((i / 9) * TAU) * 0.15, -1.75 + Math.sin((i / 9) * TAU) * 0.15]);
}

function crown(ctx, face, time) {
  ctx.beginPath();
  ctx.moveTo(-0.72, -0.6);
  [[-0.8, -1.2], [-0.45, -0.95], [-0.38, -1.34], [-0.13, -0.98], [0, -1.45], [0.13, -0.98], [0.38, -1.34], [0.45, -0.95], [0.8, -1.2], [0.72, -0.6]].forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.quadraticCurveTo(0, -0.42, -0.72, -0.6);
  fill(ctx, shade(ctx, -0.8, 0, 0.8, 0, "#c98a1b", "#ffe07a", "#f4b93a", "#ffe89a", "#b97a14"), "#9a6410");
  ctx.strokeStyle = "#a66f12";
  ctx.lineWidth = 0.03;
  ctx.beginPath();
  ctx.moveTo(-0.74, -0.76);
  ctx.quadraticCurveTo(0, -0.58, 0.74, -0.76);
  ctx.stroke();
  [[-0.8, -1.2, "#5ad1ff"], [-0.38, -1.34, "#ff6f91"], [0, -1.45, "#a98bff"], [0.38, -1.34, "#ff6f91"], [0.8, -1.2, "#5ad1ff"], [-0.4, -0.66, "#7be0a5"], [0, -0.61, "#ff6f91"], [0.4, -0.66, "#7be0a5"]].forEach(([x, y, color], i) => {
    shape(ctx, "circle", x, y, 0.065);
    fill(ctx, color, "#8b5a0c", 0.015);
    const light = Math.max(0, Math.sin(time * 2.6 + i * 1.9));
    shape(ctx, "spark", x - 0.02, y - 0.02, 0.17 * light ** 3 + 0.001);
    fill(ctx, "#ffffff");
  });
}

function catEars(ctx, face) {
  onHead(ctx, face, () => {
    for (const side of [-1, 1]) {
      const ear = (k) => {
        ctx.beginPath();
        ctx.moveTo(side * (0.5 - 0.3 * k), -0.9);
        ctx.quadraticCurveTo(side * (0.5 + 0.03 * k), -1.25 - 0.1 * k, side * (0.5 + 0.22 * k), -1.05 - 0.58 * k);
        ctx.quadraticCurveTo(side * (0.5 + 0.38 * k), -1.15, side * (0.5 + 0.34 * k), -0.68);
        ctx.closePath();
      };
      ear(1);
      fill(ctx, shade(ctx, 0, -1.6, 0, -0.7, "#3a3346", "#5a5069"), "#2a2433");
      ear(0.55);
      fill(ctx, "#ff9fb6");
    }
  });
  onFace(ctx, face, () => {
    for (const side of [-1, 1]) for (const k of [-1, 0, 1]) line(ctx, "rgba(255,255,255,0.92)", 0.018, [side * 0.34, 0.55 + k * 0.05], [side * 0.65, 0.53 + k * 0.1], [side * 0.98, 0.54 + k * 0.18]);
  });
}

function bunnyEars(ctx, face, time, motion) {
  onHead(ctx, face, () => {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 0.36, -0.9);
      ctx.rotate(side * 0.16 + motion.swing);
      ctx.scale(1, 1 + motion.lift);
      const ear = (w, h) => {
        ctx.beginPath();
        ctx.moveTo(-w * 0.55, 0.1);
        ctx.bezierCurveTo(-w * 1.5, -h * 0.55, -w * 0.9, -h, 0, -h);
        ctx.bezierCurveTo(w * 0.9, -h, w * 1.5, -h * 0.55, w * 0.55, 0.1);
        ctx.closePath();
      };
      ear(0.19, 1.15);
      fill(ctx, shade(ctx, 0, -1.1, 0, 0.1, "#ffffff", "#e9e2ee"), "#cfc4d6");
      ear(0.1, 0.95);
      fill(ctx, "#ffb7c9");
      ctx.restore();
    }
  });
}

function flowerCrown(ctx) {
  const COLORS = ["#ff8fb1", "#ffd166", "#b79cff", "#ffffff", "#ff9e7a"];
  const at = (i) => [Math.sin(i * 0.26) * 0.86, -0.42 - Math.cos(i * 0.26) * 0.34];
  for (let i = -5; i <= 5; i++) {
    const [x, y] = at(i + 0.5);
    ctx.fillStyle = i % 2 ? "#4f9d69" : "#6cba7e";
    ctx.beginPath();
    ctx.ellipse(x, y - 0.05, 0.14, 0.055, i * 0.5, 0, TAU);
    ctx.fill();
  }
  for (let i = -5; i <= 5; i++) {
    const [x, y] = at(i);
    const r = i % 2 ? 0.1 : 0.135;
    for (let k = 0; k < 5; k++) {
      shape(ctx, "circle", x + Math.cos((k / 5) * TAU + i) * r * 0.62, y + Math.sin((k / 5) * TAU + i) * r * 0.62, r * 0.55);
      fill(ctx, COLORS[(i + 5) % 5], "rgba(80,40,60,0.18)", 0.01);
    }
    shape(ctx, "circle", x, y, r * 0.36);
    fill(ctx, i % 2 ? "#f2a93b" : "#8a5a2b");
  }
}

// ---- On the face ----

function trace(ctx, face, list, isClosed = true) {
  ctx.beginPath();
  list.forEach((i) => ctx.lineTo(...pointOf(face, i)));
  if (isClosed) ctx.closePath();
}

/** Lines and red cheeks; the soft colors under them are in painter.js. */
function cartoonLines(ctx, face) {
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.strokeStyle = "#3b2330";
  ctx.lineWidth = face.size * 0.03;
  for (const eye of EYES) {
    trace(ctx, face, eye.slice(0, 9), false);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(59,35,48,0.75)";
  for (const brow of BROWS) {
    trace(ctx, face, brow);
    ctx.fill();
  }
  ctx.lineWidth = face.size * 0.014;
  trace(ctx, face, LIPS);
  ctx.stroke();
  for (const i of [205, 425]) {
    const [x, y] = pointOf(face, i);
    const g = ctx.createRadialGradient(x, y, 0, x, y, face.size * 0.2);
    g.addColorStop(0, "rgba(255,105,125,0.5)");
    g.addColorStop(1, "rgba(255,105,125,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - face.size * 0.2, y - face.size * 0.2, face.size * 0.4, face.size * 0.4);
  }
}

const between = (face, a, b, k) => {
  const [p, q] = [pointOf(face, a), pointOf(face, b)];
  return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
};
function stripes(ctx, face) {
  // From beside the nose to the side of the face.
  for (const [nose, low, side, sideLow] of [[36, 187, 123, 147], [266, 411, 352, 376]]) {
    ["#ff5d73", "#ffffff", "#3fb8ff"].forEach((color, i) => {
      const from = between(face, nose, low, i * 0.42);
      const to = between(face, side, sideLow, i * 0.95 - 0.35);
      line(ctx, color, face.size * 0.065, from, to);
    });
  }
}

const FRECKLES = [[5, 51], [195, 281], [45, 4], [275, 5], [134, 51], [363, 281], [50, 205], [36, 142], [101, 118], [117, 50], [205, 36], [118, 119], [100, 101], [142, 100], [123, 50], [280, 425], [266, 371], [330, 347], [346, 280], [425, 266], [347, 348], [329, 330], [371, 329], [352, 280]];
function freckles(ctx, face) {
  FRECKLES.forEach(([a, b], i) => {
    for (const k of [0, 1, 2]) {
      const [x, y] = between(face, a, b, (k + chance(i * 3 + k)) / 3);
      ctx.fillStyle = `rgba(128,72,42,${0.4 + chance(i + k * 40) * 0.35})`;
      ctx.beginPath();
      ctx.arc(x + (chance(i * 7 + k) - 0.5) * face.size * 0.05, y + (chance(i * 5 + k) - 0.5) * face.size * 0.05, face.size * (0.009 + chance(i * 9 + k) * 0.009), 0, TAU);
      ctx.fill();
    }
  });
}

function stickerFrame(ctx, face, time) {
  const [L, T, R, B] = [-1.15, -1.15, 1.15, 1.55];
  const border = () => {
    ctx.beginPath();
    ctx.roundRect(L, T, R - L, B - T, 0.28);
  };
  for (const [color, width, dash] of [["#ffffff", 0.12, []], ["#ff8fb1", 0.07, []], ["#ffe08a", 0.03, [0.09, 0.09]]]) {
    border();
    ctx.setLineDash(dash);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  ctx.setLineDash([]);
  [["heart", L, T, "#ff5d73"], ["star", R, T, "#ffc93c"], ["star", L, B, "#7ecbff"], ["heart", R, B, "#b18cff"], ["star", 0, T, "#8fe3b0"], ["heart", 0, B, "#ff9e5e"]].forEach(([kind, x, y, color], i) => {
    shape(ctx, kind, x, y, 0.17, Math.sin(time * 1.5 + i) * 0.18);
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 0.07;
    ctx.stroke();
    fill(ctx, color);
  });
}

// ---- Around the head ----

function orbit(ctx, time, kind, colors) {
  const COUNT = 8;
  const items = Array.from({ length: COUNT }, (_, i) => {
    const a = time * 1.1 + (i / COUNT) * TAU;
    return { x: Math.cos(a) * 1.3, y: -0.35 + Math.sin(a) * 0.3, depth: Math.sin(a), color: colors[i % colors.length], turn: Math.sin(time * 2 + i) * 0.3 };
  });
  const draw = ({ x, y, depth, color, turn }) => {
    shape(ctx, kind, x, y, 0.13 + depth * 0.04, turn);
    fill(ctx, color, "rgba(255,255,255,0.85)", 0.025);
  };
  ctx.save(); // the far ones are behind the head
  ctx.beginPath();
  ctx.rect(-3, -3, 6, 6);
  ctx.ellipse(0, 0.2, 0.86, 1.3, 0, 0, TAU);
  ctx.clip("evenodd");
  items.filter((i) => i.depth < 0).forEach(draw);
  ctx.restore();
  items.filter((i) => i.depth >= 0).forEach(draw);
}

function sparkles(ctx, time) {
  for (let i = 0; i < 18; i++) {
    const beat = time * 0.7 + chance(i);
    const turn = Math.floor(beat); // a new place for each life
    const a = chance(i + turn * 31) * TAU;
    const far = 1.02 + chance(i * 3 + turn * 17) * 0.45;
    const light = Math.sin((beat - turn) * Math.PI);
    shape(ctx, "spark", Math.cos(a) * far, 0.2 + Math.sin(a) * far * 1.25, 0.02 + light * (0.1 + chance(i * 5) * 0.1));
    fill(ctx, ["#fff6c9", "#ffffff", "#ffd1ec", "#c9f0ff"][i % 4]);
  }
}

// ---- Reactions; p: 0 at the start, 1 at the end ----

const REACTIONS = {
  smile(ctx, p) {
    const grow = p < 0.25 ? p * 4.6 : 1.15 - Math.min(0.15, (p - 0.25) * 0.6);
    ctx.globalAlpha *= Math.min(1, (1 - p) * 2.5);
    for (const [x, r, delay] of [[0.95, 0.34, 0], [1.3, 0.17, 0.12], [0.72, 0.13, 0.2]]) {
      if (p < delay) continue;
      shape(ctx, "heart", x + Math.sin(p * 7 + x) * 0.06, -0.35 - (p - delay) * 0.75, r * grow, -0.15);
      fill(ctx, "#ff4d6d", "#ffffff", 0.035);
    }
  },
  wide(ctx, p) {
    ctx.globalAlpha *= Math.min(1, (1 - p) * 2.5);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU + chance(i);
      const far = 0.35 + p * (0.75 + chance(i * 3) * 0.5);
      shape(ctx, "spark", Math.cos(a) * far * 1.35, Math.sin(a) * far * 0.8, 0.08 + chance(i * 7) * 0.1, p * 2);
      fill(ctx, ["#fff3b0", "#ffffff", "#bdefff"][i % 3]);
    }
  },
  brows(ctx, p) {
    ctx.globalAlpha *= Math.min(1, (1 - p) * 2);
    const out = 1 - (1 - p) ** 3;
    for (let i = 0; i < 11; i++) {
      const a = Math.PI * (1.08 + (i / 10) * 0.84);
      const at = (d) => [Math.cos(a) * d * 1.05, -0.45 + Math.sin(a) * d * 0.85];
      line(ctx, ["#ffcf4a", "#ff7a59", "#5ad1ff"][i % 3], 0.06, at(0.55 + out * 0.5), at(0.68 + out * (0.55 + (i % 2) * 0.2)));
    }
  },
};
export const REACTION_MS = 1300;

/** Draws a filter. time in seconds. motion: see createMotion. reaction: 0 to 1 while one runs, otherwise null. */
export function drawArt(ctx, id, face, { time = 0, motion = { swing: 0, lift: 0 }, reaction = null } = {}) {
  const head = (draw) => onHead(ctx, face, () => draw(ctx, face, time));
  const circles = (r) => (side) => shape(ctx, "circle", side * LENS, 0.03, r);
  switch (id) {
    case "round":
      return glasses(ctx, face, { color: "#b88a3e", width: 0.035, lens: circles(0.25), pane: (side) => (wash(ctx, "rgba(215,235,245,0.13)"), glint(ctx, side, face.yaw, 0.16)) });
    case "shades":
      return glasses(ctx, face, {
        color: "#14161c",
        width: 0.05,
        lens(side) {
          ctx.beginPath();
          ctx.moveTo(side * 0.07, -0.15);
          ctx.quadraticCurveTo(side * 0.36, -0.22, side * 0.66, -0.17);
          ctx.quadraticCurveTo(side * 0.67, 0.24, side * 0.38, 0.25);
          ctx.quadraticCurveTo(side * 0.1, 0.25, side * 0.07, -0.15);
          ctx.closePath();
        },
        pane(side) {
          wash(ctx, shade(ctx, 0, -0.2, 0, 0.27, "#10131b", "#2b3550", "#55658c"));
          glint(ctx, side, face.yaw, 0.3);
        },
      });
    case "stars":
      return glasses(ctx, face, {
        color: "#7a4cff",
        width: 0.055,
        lens: (side) => {
          ctx.beginPath();
          ctx.roundRect(side * LENS - 0.27, -0.19, 0.54, 0.42, 0.15);
        },
        pane(side) {
          wash(ctx, "rgba(122,76,255,0.28)");
          [[-0.14, -0.06, 0.07], [0.1, 0.08, 0.09], [0.13, -0.1, 0.045], [-0.08, 0.13, 0.05]].forEach(([x, y, r], i) => {
            shape(ctx, "star", side * LENS + x, y + 0.02, r, i);
            fill(ctx, "#ffe27a");
          });
        },
      });
    case "hearts":
      return glasses(ctx, face, {
        color: "#d81e50",
        width: 0.045,
        lens: (side) => shape(ctx, "heart", side * 0.36, 0.04, 0.27, side * -0.08),
        pane: (side) => (wash(ctx, shade(ctx, 0, -0.25, 0, 0.3, "rgba(255,70,120,0.78)", "rgba(255,140,175,0.55)")), glint(ctx, side, face.yaw, 0.28)),
      });
    case "party": return head(partyHat);
    case "crown": return head(crown);
    case "cat": return catEars(ctx, face);
    case "bunny": return bunnyEars(ctx, face, time, motion);
    case "flowers": return head(flowerCrown);
    case "cartoon": return cartoonLines(ctx, face);
    case "stripes": return stripes(ctx, face);
    case "freckles": return freckles(ctx, face);
    case "frame": return head(stickerFrame);
    case "orbithearts": return head(() => orbit(ctx, time, "heart", ["#ff4d6d", "#ff8fb1", "#ff6b9d"]));
    case "orbitstars": return head(() => orbit(ctx, time, "star", ["#ffd23f", "#ffec99", "#ffb347"]));
    case "sparkles": return head(() => sparkles(ctx, time));
    default:
      if (REACTIONS[id] && reaction !== null) head(() => REACTIONS[id](ctx, reaction));
  }
}

/** The soft bounce of the bunny ears: a spring that the head's movement pushes. */
export function createMotion() {
  const now = { swing: 0, lift: 0 };
  const speed = { swing: 0, lift: 0 };
  let last = null;
  return function move(face, time) {
    const step = last ? Math.min(0.1, Math.max(0, time - last.time)) : 0;
    const push = last ? { swing: (last.at[0] - face.origin[0]) / face.size, lift: (face.origin[1] - last.at[1]) / face.size } : { swing: 0, lift: 0 };
    for (const key of ["swing", "lift"]) {
      speed[key] += push[key] * 5;
      for (let i = 0; i < 4; i++) {
        speed[key] += (-now[key] * 90 - speed[key] * 7) * (step / 4);
        now[key] = Math.min(0.45, Math.max(-0.45, now[key] + speed[key] * (step / 4)));
      }
    }
    last = { time, at: [...face.origin] };
    return now;
  };
}
