/** Simple shapes drawn on top of a video. Places come from the time alone, so nothing has to be remembered. */
const COLORS = ["#ff4d6d", "#ffd166", "#06d6a0", "#4cc9f0", "#b388ff", "#ff9f1c"];
const TAU = Math.PI * 2;
/** A fixed random number from 0 to 1 for particle i. */
const chance = (i, salt) => {
  const value = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return value - Math.floor(value);
};
const unitOf = ({ width, height }) => Math.min(height, width * 1.5);

function sunglasses(ctx, area) {
  const u = unitOf(area);
  const x = area.x + area.width / 2;
  const y = area.y + area.height * 0.41;
  const [w, h, gap] = [u * 0.155, u * 0.105, u * 0.022];
  ctx.lineWidth = u * 0.012;
  ctx.strokeStyle = "#111";
  ctx.beginPath();
  ctx.moveTo(x - gap, y - h * 0.15);
  ctx.quadraticCurveTo(x, y - h * 0.4, x + gap, y - h * 0.15);
  for (const side of [-1, 1]) {
    ctx.moveTo(x + side * (gap + w), y - h * 0.3);
    ctx.lineTo(x + side * (gap + w + u * 0.045), y - h * 0.42);
  }
  ctx.stroke();
  for (const side of [-1, 1]) {
    const left = side < 0 ? x - gap - w : x + gap;
    const shade = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2);
    shade.addColorStop(0, "#05070a");
    shade.addColorStop(1, "#2b3a55");
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.roundRect(left, y - h / 2, w, h, [h * 0.22, h * 0.22, h * 0.5, h * 0.5]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
    ctx.beginPath();
    ctx.moveTo(left + w * 0.16, y - h * 0.34);
    ctx.lineTo(left + w * 0.36, y - h * 0.34);
    ctx.lineTo(left + w * 0.22, y + h * 0.16);
    ctx.lineTo(left + w * 0.08, y + h * 0.06);
    ctx.fill();
  }
}

function hat(ctx, area) {
  const u = unitOf(area);
  const x = area.x + area.width / 2;
  const top = area.y + u * 0.035;
  const bottom = area.y + u * 0.235;
  const half = u * 0.115;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, top);
  ctx.lineTo(x + half, bottom);
  ctx.quadraticCurveTo(x, bottom + u * 0.035, x - half, bottom);
  ctx.closePath();
  ctx.fillStyle = "#7c3aed";
  ctx.fill();
  ctx.clip();
  ctx.lineWidth = u * 0.026;
  for (const [i, color] of ["#ffd166", "#06d6a0", "#ff4d6d"].entries()) {
    const y = top + u * (0.1 + i * 0.062);
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - half, y + u * 0.03);
    ctx.lineTo(x + half, y - u * 0.03);
    ctx.stroke();
  }
  ctx.restore();
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = COLORS[i % COLORS.length];
    ctx.beginPath();
    ctx.arc(x + Math.cos((i / 9) * TAU) * u * 0.02, top + Math.sin((i / 9) * TAU) * u * 0.02, u * 0.013, 0, TAU);
    ctx.fill();
  }
}

function confetti(ctx, area, time, count) {
  const u = unitOf(area);
  for (let i = 0; i < count; i++) {
    const way = (chance(i, 1) + time * (0.09 + chance(i, 2) * 0.1)) % 1;
    const size = u * (0.014 + chance(i, 3) * 0.014);
    const x = area.x + area.width * chance(i, 4) + Math.sin(time * 2 + i) * u * 0.02;
    const y = area.y + way * (area.height + size * 2) - size;
    const flip = Math.abs(Math.cos(time * (2 + chance(i, 5) * 3) + i)); // turns in the air
    ctx.fillStyle = COLORS[i % COLORS.length];
    ctx.fillRect(x - size / 2, y - (size * flip) / 2, size, Math.max(1, size * 1.5 * flip));
  }
}

function snow(ctx, area, time, count) {
  const u = unitOf(area);
  ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const size = u * (0.004 + chance(i, 3) * 0.008);
    const way = (chance(i, 1) + time * (0.05 + chance(i, 3) * 0.07)) % 1;
    const x = area.x + area.width * chance(i, 4) + Math.sin(time * 0.8 + i * 2) * u * 0.03;
    const y = area.y + way * (area.height + size * 2) - size;
    ctx.moveTo(x + size, y);
    ctx.arc(x, y, size, 0, TAU);
  }
  ctx.fill();
}

function sparkle(ctx, area, time) {
  const u = unitOf(area);
  for (let i = 0; i < 16; i++) {
    const right = i & 1;
    const low = i & 2;
    const glow = Math.max(0, Math.sin(time * (1.6 + chance(i, 1)) + chance(i, 2) * TAU));
    if (glow < 0.05) continue;
    const x = area.x + (right ? area.width - chance(i, 3) * u * 0.24 - u * 0.03 : chance(i, 3) * u * 0.24 + u * 0.03);
    const y = area.y + (low ? area.height - chance(i, 4) * u * 0.24 - u * 0.03 : chance(i, 4) * u * 0.24 + u * 0.03);
    const size = u * (0.035 + chance(i, 5) * 0.035) * glow;
    ctx.fillStyle = i % 3 ? "#fff6c9" : "#ffd166";
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.quadraticCurveTo(x, y, x + size, y);
    ctx.quadraticCurveTo(x, y, x, y + size);
    ctx.quadraticCurveTo(x, y, x - size, y);
    ctx.quadraticCurveTo(x, y, x, y - size);
    ctx.fill();
  }
}

const DRAW = { sunglasses, hat, confetti: (...args) => confetti(...args, 34), snow: (...args) => snow(...args, 46), sparkle };

/** area: the visible part of the video. */
export function drawExtra(ctx, id, area) {
  if (!DRAW[id]) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(area.x, area.y, area.width, area.height);
  ctx.clip();
  DRAW[id](ctx, area, (performance.timeOrigin + performance.now()) / 1000 % 100000);
  ctx.restore();
}
