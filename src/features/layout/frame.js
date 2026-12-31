import { gridLayout } from "../../lib/tileLayout.js";
import { arrangeGrid, limitsFor } from "./shares.js";

/**
 * The host's own layout of the 16:9 recording: the picture is cut into lines, and every line into
 * cells, so it is always full. { dir, lines: [{ size, cells: [{ key, size }] }] }, all sizes 0 to 1.
 * dir "cols" (2 or 3 people): lines are columns, normally with one person each, in full height.
 * dir "rows" (4 or more): lines are the rows of the normal grid.
 */
export const HEIGHT_LIMITS = [0.2, 0.8];
const FULL = 0.995;
const sum = (list) => list.reduce((a, b) => a + b, 0);
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

export function frameFrom(keys, shares) {
  const sizes = shares || keys.map(() => 1 / keys.length);
  if (keys.length <= 3) return { dir: "cols", lines: keys.map((key, i) => ({ size: sizes[i], cells: [{ key, size: 1 }] })) };
  const rows = [];
  gridLayout(keys.length, 1920, 1080, 16).tiles.forEach((t, i) => (rows[t.row - 1] ||= []).push(i));
  return {
    dir: "rows",
    lines: rows.map((row) => {
      const total = sum(row.map((i) => sizes[i]));
      const size = shares ? total : 1 / rows.length;
      return { size, cells: row.map((i) => ({ key: keys[i], size: sizes[i] / total })) };
    }),
  };
}

const keysOf = (frame) => frame.lines.flatMap((line) => line.cells.map((cell) => cell.key));
function find(frame, key) {
  const l = frame.lines.findIndex((line) => line.cells.some((cell) => cell.key === key));
  return [l, frame.lines[l].cells.findIndex((cell) => cell.key === key)];
}
const copy = (frame) => ({ dir: frame.dir, lines: frame.lines.map((line) => ({ size: line.size, cells: line.cells.map((cell) => ({ ...cell })) })) });

export function sizeIn(frame, key) {
  const [l, c] = find(frame, key);
  const [line, cell] = [frame.lines[l].size, frame.lines[l].cells[c].size];
  return frame.dir === "cols" ? { width: line, height: cell } : { width: cell, height: line };
}

// ---- Limits ----

function lineBounds(frame, count) {
  if (frame.dir === "cols") return frame.lines.map(() => (frame.lines.length > 1 ? limitsFor(count) : [1, 1]));
  const [low, high] = limitsFor(count); // of the area
  return frame.lines.map(({ cells }) => [Math.max(HEIGHT_LIMITS[0], ...cells.map((c) => low / c.size)), Math.min(HEIGHT_LIMITS[1], ...cells.map((c) => high / c.size))]);
}
function cellBounds(frame, l, count) {
  const line = frame.lines[l];
  if (line.cells.length < 2) return [[1, 1]];
  const [low, high] = limitsFor(count);
  return line.cells.map(() => (frame.dir === "cols" ? HEIGHT_LIMITS : [low / line.size, high / line.size]));
}

/** Scales a list to a total, with nobody outside their bounds. */
function spread(list, total, bounds) {
  const result = [...list];
  const free = new Set(list.keys());
  while (free.size) {
    const rest = total - sum(result.filter((_, i) => !free.has(i)));
    const now = sum([...free].map((i) => list[i]));
    for (const i of free) result[i] = (list[i] / now) * rest;
    const off = [...free].map((i) => [i, clamp(result[i], ...bounds[i]) - result[i]]).filter(([, d]) => Math.abs(d) > 1e-9);
    if (!off.length) break;
    const balance = sum(off.map(([, d]) => d));
    for (const [i, d] of off) {
      if (balance !== 0 && Math.sign(d) !== Math.sign(balance)) continue;
      result[i] += d;
      free.delete(i);
    }
  }
  return result;
}

/** Gives one item a new size; `others` (indexes) make room. Returns { sizes, limit: "min" | "max" | "" }. */
function resize(sizes, index, others, wanted, bounds) {
  const total = sizes[index] + sum(others.map((i) => sizes[i]));
  const low = Math.max(bounds[index][0], total - sum(others.map((i) => bounds[i][1])));
  const high = Math.min(bounds[index][1], total - sum(others.map((i) => bounds[i][0])));
  const next = low > high ? sizes[index] : clamp(wanted, low, high);
  const result = [...sizes];
  result[index] = next;
  spread(others.map((i) => sizes[i]), total - next, others.map((i) => bounds[i])).forEach((size, n) => (result[others[n]] = size));
  return { sizes: result, limit: wanted > next + 1e-4 ? "max" : wanted < next - 1e-4 ? "min" : "" };
}
const rest = (list, index) => [...list.keys()].filter((i) => i !== index);

function resizeLine(frame, l, others, wanted) {
  const { sizes, limit } = resize(frame.lines.map((line) => line.size), l, others, wanted, lineBounds(frame, keysOf(frame).length));
  sizes.forEach((size, i) => (frame.lines[i].size = size));
  return { frame, limit };
}
function resizeCell(frame, l, c, others, wanted) {
  const { cells } = frame.lines[l];
  const { sizes, limit } = resize(cells.map((cell) => cell.size), c, others, wanted, cellBounds(frame, l, keysOf(frame).length));
  sizes.forEach((size, i) => (cells[i].size = size));
  return { frame, limit };
}

// ---- Changes; all return { frame, limit } with a new frame ----

const evenColumns = (lines) => lines.map((line) => ({ ...line, size: 1 / lines.length }));

export function setWidth(old, key, wanted) {
  const frame = copy(old);
  const [l, c] = find(frame, key);
  if (frame.dir === "rows") return resizeCell(frame, l, c, rest(frame.lines[l].cells, c), wanted);
  if (frame.lines.length > 1) return resizeLine(frame, l, rest(frame.lines, l), wanted);
  if (wanted >= FULL) return { frame, limit: "" };
  // Two people, one above the other: less than the full width puts them side by side again.
  frame.lines = evenColumns(frame.lines[0].cells.map((cell) => ({ cells: [{ ...cell, size: 1 }] })));
  return setWidth(frame, key, wanted);
}

export function setHeight(old, key, wanted) {
  const frame = copy(old);
  const [l, c] = find(frame, key);
  if (frame.dir === "rows") return resizeLine(frame, l, rest(frame.lines, l), wanted);
  const own = frame.lines[l];
  if (own.cells.length > 1) {
    if (wanted < FULL) return resizeCell(frame, l, c, rest(own.cells, c), wanted);
    // Full height again: the others in this column get columns of their own.
    frame.lines.splice(l, 1, ...own.cells.map((cell) => ({ cells: [{ ...cell, size: 1 }] })));
    frame.lines = evenColumns(frame.lines);
    return { frame, limit: "" };
  }
  if (wanted >= FULL || frame.lines.length < 2) return { frame, limit: "" };
  // Room below or above this tile: the neighbor moves there, so nothing stays empty.
  const isNext = l + 1 < frame.lines.length;
  const from = frame.lines[isNext ? l + 1 : l - 1];
  const [moved] = isNext ? from.cells.splice(0, 1) : from.cells.splice(-1, 1);
  if (from.cells.length) from.cells.forEach((cell) => (cell.size = 1 / from.cells.length));
  own.cells = (isNext ? [own.cells[0], moved] : [moved, own.cells[0]]).map((cell) => ({ ...cell, size: 0.5 }));
  frame.lines = evenColumns(frame.lines.filter((line) => line.cells.length));
  return setHeight(frame, key, wanted);
}

/** The sides of a tile that can be moved. */
export function edgesOf(frame, key) {
  const [l, c] = find(frame, key);
  const isCols = frame.dir === "cols";
  const [before, after] = isCols ? ["left", "right"] : ["top", "bottom"]; // sides shared with other lines
  const [start, end] = isCols ? ["top", "bottom"] : ["left", "right"]; // sides shared inside the line
  const { cells } = frame.lines[l];
  const edges = [];
  if (l > 0) edges.push(before);
  if (l < frame.lines.length - 1) edges.push(after);
  if (c > 0) edges.push(start);
  if (c < cells.length - 1) edges.push(end);
  if (isCols && cells.length === 1 && frame.lines.length > 1) edges.push("bottom"); // full height: can be made lower
  if (isCols && frame.lines.length === 1) edges.push("right"); // full width: can be made narrower
  return edges;
}

/** Moves one side of a tile; growth is a part of the picture's width or height. */
export function moveEdge(old, key, side, growth) {
  const [l, c] = find(old, key);
  const isAcross = side === "left" || side === "right";
  const step = side === "right" || side === "bottom" ? 1 : -1;
  const isLine = isAcross === (old.dir === "cols");
  const size = sizeIn(old, key)[isAcross ? "width" : "height"];
  const list = isLine ? old.lines : old.lines[l].cells;
  const at = isLine ? l : c;
  if (!list[at + step]) return (isAcross ? setWidth : setHeight)(old, key, size + growth);
  const frame = copy(old);
  return isLine ? resizeLine(frame, l, [l + step], size + growth) : resizeCell(frame, l, c, [c + step], size + growth);
}

/** The same layout without some people; null when the normal layout is the better answer. */
function without(frame, keys) {
  const next = copy(frame);
  next.lines = next.lines.map((line) => ({ ...line, cells: line.cells.filter((cell) => keys.includes(cell.key)) })).filter((line) => line.cells.length);
  if (keys.length < 2 || (next.dir === "rows") !== keys.length > 3 || (next.dir === "cols" && next.lines.length < 2)) return null;
  next.lines.forEach((line, l) => {
    const total = sum(line.cells.map((cell) => cell.size));
    line.cells.forEach((cell) => (cell.size /= total));
    line.size = frame.lines.find((old) => old.cells.some((cell) => cell.key === line.cells[0].key)).size;
  });
  const total = sum(next.lines.map((line) => line.size));
  const sizes = spread(next.lines.map((line) => line.size / total), 1, lineBounds(next, keys.length));
  next.lines.forEach((line, l) => (line.size = sizes[l]));
  return isValid(next, keys) ? next : null;
}

function isValid(frame, keys) {
  const inside = (value, [low, high]) => value > low - 0.01 && value < high + 0.01;
  const found = keysOf(frame);
  return (
    found.length === keys.length && new Set(found).size === found.length && keys.every((key) => found.includes(key)) &&
    Math.abs(sum(frame.lines.map((line) => line.size)) - 1) < 0.01 &&
    lineBounds(frame, keys.length).every((bounds, l) => inside(frame.lines[l].size, bounds)) &&
    frame.lines.every((line, l) => Math.abs(sum(line.cells.map((cell) => cell.size)) - 1) < 0.01 && cellBounds(frame, l, keys.length).every((bounds, c) => inside(line.cells[c].size, bounds)))
  );
}

/** Saved frames: { [number of people]: frame }. Anything damaged is dropped. */
export function cleanFrames(frames) {
  const result = {};
  for (const count of [2, 3, 4, 5, 6]) {
    try {
      const frame = frames?.[count];
      const keys = keysOf(frame);
      if (["cols", "rows"].includes(frame.dir) && (frame.dir === "rows") === count > 3 && keys.length === count && keys.every((key) => typeof key === "string" && key.length < 40) && isValid(frame, keys)) result[count] = copy(frame);
    } catch {
      // No frame for this number, or damaged data.
    }
  }
  return result;
}

/** The saved frame for exactly these people, or the one with everyone minus the hidden ones. */
export function savedFrame(frames, keys, everyone) {
  const fits = (list) => {
    const frame = frames[list.length];
    return frame && list.every((key) => keysOf(frame).includes(key)) ? frame : null;
  };
  if (keys.length < 2) return null;
  const whole = keys.length < everyone.length && fits(everyone);
  return fits(keys) || (whole ? without(whole, keys) : null);
}

/** Boxes in the order of keys. Two and three people keep the margins of their normal layout. */
export function placeFrame(frame, keys, width, height, gap, pairInset) {
  const { box, space } = arrangeGrid(keys.length, null, true, width, height, gap, pairInset);
  const boxes = {};
  const isCols = frame.dir === "cols";
  const [lineSpace, cellSpace] = isCols ? [box.width, box.height] : [box.height, box.width];
  let at = 0;
  for (const line of frame.lines) {
    const size = (lineSpace - space * (frame.lines.length - 1)) * line.size;
    let along = 0;
    for (const cell of line.cells) {
      const length = (cellSpace - space * (line.cells.length - 1)) * cell.size;
      boxes[cell.key] = isCols ? { x: box.x + at, y: box.y + along, width: size, height: length } : { x: box.x + along, y: box.y + at, width: length, height: size };
      along += length + space;
    }
    at += size + space;
  }
  return keys.map((key) => boxes[key]);
}
