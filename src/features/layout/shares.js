import { gridLayout } from "../../lib/tileLayout.js";

/**
 * Sizes are one number per person: their share of the whole area. A row is as high as its people's
 * shares together, and each person's width is their part of that row. So every grid, on any screen,
 * stays full with the same numbers. With two or three side by side the share is simply the width.
 */
export const limitsFor = (count) => (count <= 2 ? [0.3, 0.7] : count === 3 ? [0.2, 0.5] : count === 4 ? [0.15, 0.4] : [0.1, 0.4]);
export const SIZES = { small: "Small", normal: "Normal", large: "Large" };
const targetFor = (size, count) => ({ small: limitsFor(count)[0], normal: 1 / count, large: limitsFor(count)[1] })[size];
const sum = (list) => list.reduce((a, b) => a + b, 0);
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

/** Everyone together exactly 1, and nobody outside the limits. fixed: the index that keeps its size. */
export function fitShares(list, fixed = -1) {
  const [low, high] = limitsFor(list.length);
  const result = [...list];
  const free = new Set(list.keys());
  if (fixed >= 0) {
    result[fixed] = clamp(list[fixed], low, high);
    free.delete(fixed);
  }
  while (free.size) {
    const rest = 1 - sum(result.filter((_, i) => !free.has(i)));
    const total = sum([...free].map((i) => list[i]));
    for (const i of free) result[i] = total > 0 ? (list[i] / total) * rest : rest / free.size;
    const off = [...free].map((i) => [i, clamp(result[i], low, high) - result[i]]).filter(([, d]) => Math.abs(d) > 1e-9);
    if (!off.length) break;
    const balance = sum(off.map(([, d]) => d)); // more too small than too large, or the other way round
    for (const [i, d] of off) {
      if (balance !== 0 && Math.sign(d) !== Math.sign(balance)) continue;
      result[i] += d;
      free.delete(i);
    }
  }
  return result;
}

export function withSize(shares, index, size) {
  const next = [...shares];
  next[index] = targetFor(size, shares.length);
  return fitShares(next, index);
}
export const sizeOf = (share, count) => Object.keys(SIZES).find((size) => Math.abs(targetFor(size, count) - share) < 0.005) || "";
export const equalShares = (count) => Array(count).fill(1 / count);

/** rows: lists of indexes. Fills the box exactly, apart from the gaps. */
export function placeShares(rows, shares, box, gap) {
  const boxes = [];
  const space = box.height - gap * (rows.length - 1);
  let { y } = box;
  for (const row of rows) {
    const total = sum(row.map((i) => shares[i]));
    const height = space * total;
    let { x } = box;
    for (const i of row) {
      const width = ((box.width - gap * (row.length - 1)) * shares[i]) / total;
      boxes[i] = { x, y, width, height };
      x += width + gap;
    }
    y += height + gap;
  }
  return boxes;
}

/** Phones, four people or more: rows that make every tile nearly square, so the faces are as large as possible. */
function phoneRows(count, width, height) {
  const shape = (columns) => Math.abs(Math.log(width / columns / (height / Math.ceil(count / columns)) / 1.2));
  const columns = Array.from({ length: count }, (_, i) => i + 1).reduce((a, b) => (shape(b) < shape(a) ? b : a));
  return Array.from({ length: Math.ceil(count / columns) }, (_, r) => Array.from({ length: Math.min(columns, count - r * columns) }, (_, i) => r * columns + i));
}

/**
 * The grid of the call. shares: null for the normal layout, exactly as gridLayout gives it.
 * Own sizes use the area that the normal grid covers; isFull uses everything there is.
 * pairInset: two people's frames are this much smaller on every side. Three people always fill the
 * full height, and start and end at the same height as two. isPhone: only for the call on a phone's own
 * screen, never for a recording: four people or more fill the whole area.
 */
export function arrangeGrid(count, shares, isFull, width, height, gap, pairInset, isPhone = false) {
  if (isPhone && count > 3 && width > 0 && height > 0) {
    const rows = phoneRows(count, width, height);
    const box = { x: gap, y: gap, width: Math.max(0, width - gap * 2), height: Math.max(0, height - gap * 2) };
    return { rows, box, space: gap, tiles: placeShares(rows, shares || equalShares(count), box, gap) };
  }
  const inset = count === 2 ? pairInset : 0;
  const { tiles: grid } = gridLayout(count, width, height, gap);
  const tiles = inset ? grid.map((t) => ({ ...t, x: t.x + inset, y: t.y + inset, width: Math.max(0, t.width - inset * 2), height: Math.max(0, t.height - inset * 2) })) : grid;
  const rows = [];
  tiles.forEach((t, i) => (rows[t.row - 1] ||= []).push(i));
  const edge = gap + inset;
  const space = gap + inset * 2; // between two tiles
  let box = { x: edge, y: edge, width: Math.max(0, width - edge * 2), height: Math.max(0, height - edge * 2) };
  if (count === 3) box = { ...box, y: gap + pairInset, height: Math.max(0, height - (gap + pairInset) * 2) };
  else if (!isFull && count > 2) {
    const x = Math.min(...tiles.map((t) => t.x));
    const y = Math.min(...tiles.map((t) => t.y));
    box = { x, y, width: Math.max(...tiles.map((t) => t.x + t.width)) - x, height: Math.max(...tiles.map((t) => t.y + t.height)) - y };
  }
  return { rows, box, space, tiles: count === 3 || (count > 1 && (shares || isFull)) ? placeShares(rows, shares || equalShares(count), box, space) : tiles };
}

/** Every line that can be dragged: between two people in a row, and between two rows. */
export function dividersOf({ rows, tiles, box }) {
  const inRows = rows.flatMap((row, r) => row.slice(1).map((right, c) => {
    const a = tiles[row[c]];
    const b = tiles[right];
    return { id: `c${r}-${c}`, isVertical: true, before: [row[c]], after: [right], around: row, x: (a.x + a.width + b.x) / 2, y: a.y, length: a.height };
  }));
  const between = rows.slice(1).map((row, r) => {
    const a = tiles[rows[r][0]];
    return { id: `r${r}`, isVertical: false, before: rows[r], after: row, around: null, x: box.x, y: (a.y + a.height + tiles[row[0]].y) / 2, length: box.width };
  });
  return [...inRows, ...between];
}

/**
 * Moves a divider to where the part before it has the share `wanted`.
 * Returns the new shares and which limit stopped it: "min", "max" or "".
 */
export function moveDivider(shares, { before, after }, wanted) {
  const [low, high] = limitsFor(shares.length);
  const part = (group) => {
    const list = group.map((i) => shares[i]);
    const total = sum(list);
    return { total, least: (total * low) / Math.min(...list), most: (total * high) / Math.max(...list) };
  };
  const a = part(before);
  const b = part(after);
  const both = a.total + b.total;
  const from = Math.max(a.least, both - b.most);
  const to = Math.min(a.most, both - b.least);
  const next = from > to ? a.total : clamp(wanted, from, to);
  const result = [...shares];
  before.forEach((i) => (result[i] = (shares[i] / a.total) * next));
  after.forEach((i) => (result[i] = (shares[i] / b.total) * (both - next)));
  // Named after the person before the line when both reach a limit together.
  const limit = wanted > to + 1e-6 ? (a.most <= both - b.least + 1e-6 ? "max" : "min") : wanted < from - 1e-6 ? (a.least >= both - b.most - 1e-6 ? "min" : "max") : "";
  return { shares: result, limit, now: next, from, to };
}

// ---- Saved sizes: { [number of people]: { [key]: share } } ----

export function cleanSizes(sizes) {
  const result = {};
  for (const count of [2, 3, 4, 5, 6]) {
    const entries = Object.entries(sizes?.[count] || {});
    if (entries.length !== count || !entries.every(([key, share]) => key.length < 40 && Number.isFinite(share) && share > 0 && share <= 1)) continue;
    result[count] = Object.fromEntries(entries);
  }
  return result;
}

/** The saved shares for exactly these people, or null. */
function saved(sizes, keys) {
  const entry = sizes[keys.length];
  return entry && keys.every((key) => Object.hasOwn(entry, key)) ? keys.map((key) => entry[key]) : null;
}

/** keys: people shown. everyone: also those left out of a recording, so the others keep their proportions. */
export function sharesFor(sizes, keys, everyone = keys) {
  if (keys.length < 2) return null;
  const own = saved(sizes, keys);
  if (own) return fitShares(own);
  const all = keys.length < everyone.length && saved(sizes, everyone);
  return all ? fitShares(keys.map((key) => all[everyone.indexOf(key)])) : null;
}
