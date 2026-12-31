/** Clip maths: speed, reverse and keyframes. Times are in seconds. */
export const itemEnd = (item) => item.start + item.duration;
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const EASES = { linear: (p) => p, smooth: (p) => p * p * (3 - 2 * p), hold: () => 0 };

/** Speed is one number, or a ramp of evenly spaced points. This is its integral from 0 to f (0 to 1). */
function speedArea(points, f) {
  if (points.length === 1) return points[0] * f;
  const steps = points.length - 1;
  let area = 0;
  for (let i = 0; i < steps; i++) {
    const part = clamp(f * steps - i, 0, 1);
    if (part <= 0) break;
    area += ((points[i] + (points[i] + (points[i + 1] - points[i]) * part)) / 2) * (part / steps);
  }
  return area;
}

export function speedAt(item, local) {
  const { speed } = item;
  const at = clamp(local / item.duration, 0, 1) * (speed.length - 1);
  const i = Math.floor(at);
  return speed[i] + ((speed[i + 1] ?? speed[i]) - speed[i]) * (at - i);
}

export const averageSpeed = (item) => speedArea(item.speed, 1);
/** How much of the original media the clip uses. */
export const sourceLength = (item) => item.duration * averageSpeed(item);

/** Position in the original media. Past the end it carries on, which transitions use. */
export function sourceTime(item, local) {
  const { duration, speed } = item;
  const inside = clamp(local, 0, duration);
  const used = duration * speedArea(speed, inside / duration) + (local - inside) * speedAt(item, inside);
  return item.reverse ? item.in + sourceLength(item) - used : item.in + used;
}

/** Keyframed value of a property at a time from the start of the clip. */
export function valueAt(item, prop, local) {
  const frames = item.keyframes?.[prop];
  if (!frames?.length) return item[prop];
  if (local <= frames[0].t) return frames[0].v;
  const next = frames.findIndex((k) => k.t > local);
  if (next < 0) return frames.at(-1).v;
  const a = frames[next - 1];
  const b = frames[next];
  return a.v + (b.v - a.v) * (EASES[a.ease] || EASES.smooth)((local - a.t) / (b.t - a.t));
}

export function formatTime(seconds, fps = 0) {
  const whole = Math.floor(seconds + 1e-6);
  const pad = (n) => String(n).padStart(2, "0");
  const hours = Math.floor(whole / 3600);
  const text = `${hours ? `${hours}:${pad(Math.floor(whole / 60) % 60)}` : Math.floor(whole / 60)}:${pad(whole % 60)}`;
  return fps ? `${text}.${pad(Math.min(fps - 1, Math.floor((seconds - whole) * fps + 1e-3)))}` : text;
}
