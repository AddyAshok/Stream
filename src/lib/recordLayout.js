import { focusLayout, gridLayout } from "./tileLayout.js";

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

function landscape(count, hasScreen, largeIndex) {
  const [width, height] = FORMATS["16:9"];
  if (hasScreen) {
    const { main, strip } = focusLayout(count, width, height, LANDSCAPE_GAP, SCREEN_HEADER);
    return { screen: main, tiles: strip };
  }
  if (largeIndex >= 0 && count > 1) {
    const { main, strip } = focusLayout(count - 1, width, height, LANDSCAPE_GAP);
    return { screen: null, tiles: withLarge(strip, main, largeIndex) };
  }
  const { tiles } = gridLayout(count, width, height, LANDSCAPE_GAP);
  if (count !== 2) return { screen: null, tiles };
  const smaller = (t) => ({ ...t, x: t.x + PAIR_INSET, y: t.y + PAIR_INSET, width: t.width - PAIR_INSET * 2, height: t.height - PAIR_INSET * 2 });
  return { screen: null, tiles: tiles.map(smaller) };
}

function reel(count, hasScreen, largeIndex) {
  const [width, height] = FORMATS["9:16"];
  const split = (share) => {
    const top = { x: 0, y: 0, width, height: Math.round(height * share) };
    const y = top.height + REEL_GAP;
    return { top, bottom: { x: 0, y, width, height: height - y } };
  };
  if (hasScreen) {
    const { top, bottom } = split(0.4);
    return { screen: top, tiles: stack(count, bottom) };
  }
  if (largeIndex >= 0 && count > 1) {
    const { top, bottom } = split(0.6);
    const rest = stack(count - 1, bottom, count - 1 > 1 ? 2 : 1);
    return { screen: null, tiles: withLarge(rest, top, largeIndex) };
  }
  return { screen: null, tiles: stack(count, { x: 0, y: 0, width, height }) };
}

/**
 * Where everything goes in a recording. A shared screen always gets the main area;
 * largeIndex (-1 for none) is the person shown larger.
 */
export const recordLayout = (format, count, hasScreen, largeIndex) =>
  (format === "9:16" ? reel : landscape)(count, hasScreen, largeIndex);
