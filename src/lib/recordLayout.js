import { placeFrame } from "../features/layout/frame.js";
import { arrangeGrid, equalShares, placeShares } from "../features/layout/shares.js";
import { focusLayout } from "./tileLayout.js";

/** Full recording size of each format. All layout and drawing uses these units. */
export const FORMATS = { "16:9": [1920, 1080], "9:16": [1080, 1920] };

const LANDSCAPE_GAP = 16;
const PAIR_INSET = 21; // the room makes two people's frames slightly smaller; the 16:9 preview matches
const REEL_GAP = 8;
const SCREEN_HEADER = 60; // room for the "... is sharing their screen" label

/** Equal slots stacked in one column, or in two columns when `columns` is 2. */
function stack(count, { x, y, width, height }, columns = count > 4 ? 2 : 1) {
  const rows = Math.ceil(count / columns);
  const w = (width - REEL_GAP * (columns - 1)) / columns;
  const h = (height - REEL_GAP * (rows - 1)) / rows;
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / columns);
    const inRow = Math.min(columns, count - row * columns);
    const left = x + (width - inRow * w - (inRow - 1) * REEL_GAP) / 2;
    return { x: left + (i % columns) * (w + REEL_GAP), y: y + row * (h + REEL_GAP), width: w, height: h };
  });
}

/** Puts the large box back at the large person's place in the list. */
const withLarge = (rest, large, index) => [...rest.slice(0, index), large, ...rest.slice(index)];

function landscape(count, screenCount, largeIndex, { shares, isFull, frame, keys }) {
  const [width, height] = FORMATS["16:9"];
  if (screenCount) {
    const { mains, strip } = focusLayout(count, width, height, LANDSCAPE_GAP, SCREEN_HEADER, screenCount);
    return { screens: mains, tiles: strip };
  }
  if (largeIndex >= 0 && count > 1) {
    const { mains, strip } = focusLayout(count - 1, width, height, LANDSCAPE_GAP);
    return { screens: [], tiles: withLarge(strip, mains[0], largeIndex) };
  }
  if (frame) return { screens: [], tiles: placeFrame(frame, keys, width, height, LANDSCAPE_GAP, PAIR_INSET) };
  return { screens: [], tiles: arrangeGrid(count, shares, isFull, width, height, LANDSCAPE_GAP, PAIR_INSET).tiles };
}

function reel(count, screenCount, largeIndex, { shares, isFull }) {
  const [width, height] = FORMATS["9:16"];
  const split = (share) => {
    const top = { x: 0, y: 0, width, height: Math.round(height * share) };
    const y = top.height + REEL_GAP;
    return { top, bottom: { x: 0, y, width, height: height - y } };
  };
  if (screenCount) {
    const { top, bottom } = split(screenCount > 1 ? 0.5 : 0.4);
    return { screens: stack(screenCount, top, screenCount > 2 ? 2 : 1), tiles: stack(count, bottom) };
  }
  if (largeIndex >= 0 && count > 1) {
    const { top, bottom } = split(0.6);
    const rest = stack(count - 1, bottom, count - 1 > 1 ? 2 : 1);
    return { screens: [], tiles: withLarge(rest, top, largeIndex) };
  }
  const all = { x: 0, y: 0, width, height };
  if (count < 2 || (!shares && !isFull)) return { screens: [], tiles: stack(count, all) };
  const columns = count > 4 ? 2 : 1;
  const rows = Array.from({ length: Math.ceil(count / columns) }, (_, r) => [r * columns, r * columns + 1].slice(0, columns).filter((i) => i < count));
  return { screens: [], tiles: placeShares(rows, shares || equalShares(count), all, REEL_GAP) };
}

/**
 * Where everything goes in a recording. Shared screens always get the main area;
 * largeIndex (-1 for none) is the person shown larger.
 * own: the host's sizes, see features/layout/shares.js. frame: their own 16:9 layout, see features/layout/frame.js.
 */
export const recordLayout = (format, count, screenCount, largeIndex, own = {}) =>
  (format === "9:16" ? reel : landscape)(count, screenCount, largeIndex, own);
