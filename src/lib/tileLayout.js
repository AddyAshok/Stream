/**
 * Pure layout maths, shared by the screen and the recording canvas so both always match.
 * Every tile is 16:9 and, within a view, every participant tile has exactly the same size.
 */
const RATIO = 16 / 9;

/** Largest 16:9 width that fits in a box. */
const fitWidth = (width, height) => Math.max(0, Math.floor(Math.min(width, height * RATIO)));

/** Fixed column counts: two people side by side, three stacked. Larger groups use the best grid. */
const FIXED_COLUMNS = { 2: 2, 3: 1 };

/**
 * Equal grid. From four people on (or for one), it picks the column count that gives the biggest tiles; on wide screens it prefers
 * side by side when that is nearly as big. An incomplete last row is centred, never stretched.
 */
export function gridLayout(count, width, height, gap) {
  const options = Array.from({ length: count }, (_, i) => {
    const columns = i + 1;
    const rows = Math.ceil(count / columns);
    const tileWidth = fitWidth((width - gap * (columns + 1)) / columns, (height - gap * (rows + 1)) / rows);
    return { columns, rows, tileWidth };
  });
  const biggest = Math.max(...options.map((o) => o.tileWidth));
  const tolerance = width >= height ? 0.89 : 1;
  const { columns, rows, tileWidth } =
    options[FIXED_COLUMNS[count] - 1] || options.findLast((o) => o.tileWidth >= biggest * tolerance);
  const tileHeight = tileWidth / RATIO;
  const top = (height - rows * tileHeight - (rows - 1) * gap) / 2;

  const tiles = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / columns);
    const inRow = Math.min(columns, count - row * columns);
    const left = (width - inRow * tileWidth - (inRow - 1) * gap) / 2;
    return {
      x: left + (i % columns) * (tileWidth + gap),
      y: top + row * (tileHeight + gap),
      width: tileWidth,
      height: tileHeight,
      // CSS grid placement in half-tile columns, so a short last row can be centred.
      row: row + 1,
      column: columns - inRow + (i % columns) * 2 + 1,
    };
  });
  return { columns, rows, tileWidth, tileHeight, tiles };
}

/** One strip arrangement: `lines` rows below the main tile, or `lines` columns beside it. */
function stripOption(count, width, height, gap, header, beside, lines) {
  const perLine = Math.max(1, Math.ceil(count / lines));
  const wanted = Math.max(width * 0.2, 100);
  const stripWidth = beside
    ? fitWidth(wanted, (height - gap * (perLine + 1)) / perLine)
    : fitWidth(Math.min(wanted, (width - gap * (perLine + 1)) / perLine), height);
  const stripHeight = stripWidth / RATIO;
  const used = count ? lines * ((beside ? stripWidth : stripHeight) + gap) : 0;
  const mainWidth = beside
    ? fitWidth(width - used - gap * 2, height - header - gap * 2)
    : fitWidth(width - gap * 2, height - header - used - gap * 2);
  // Strip tiles under 90px are hard to read, so avoid them when another option exists.
  const score = mainWidth * (count && stripWidth < 90 ? 0.6 : 1);
  return { beside, lines, perLine, stripWidth, stripHeight, used, mainWidth, mainHeight: mainWidth / RATIO + header, score };
}

/**
 * One large main tile (shared screen or spotlight) with the others in an equal-sized strip.
 * header: extra height for the label above a shared screen, so the picture itself stays 16:9.
 * onlyBelow: always put the strip in one row under the main tile (used by the recording).
 */
export function focusLayout(count, width, height, gap, header = 0, onlyBelow = false) {
  const options = (onlyBelow ? [false] : [true, false]).flatMap((beside) =>
    (onlyBelow ? [1] : [1, 2]).map((lines) => stripOption(count, width, height, gap, header, beside, lines)),
  );
  const best = options.reduce((a, b) => (b.score > a.score ? b : a));
  const { beside, perLine, stripWidth, stripHeight, used, mainWidth, mainHeight } = best;
  const main = {
    x: (width - mainWidth - (beside ? used : 0)) / 2,
    y: (height - mainHeight - (beside ? 0 : used)) / 2,
    width: mainWidth,
    height: mainHeight,
  };
  const strip = Array.from({ length: count }, (_, i) => {
    const line = Math.floor(i / perLine);
    const inLine = Math.min(perLine, count - line * perLine);
    const index = i % perLine;
    const along = (size, tile) => (size - inLine * tile - (inLine - 1) * gap) / 2 + index * (tile + gap);
    return {
      x: beside ? main.x + mainWidth + gap + line * (stripWidth + gap) : along(width, stripWidth),
      y: beside ? along(height, stripHeight) : main.y + mainHeight + gap + line * (stripHeight + gap),
      width: stripWidth,
      height: stripHeight,
    };
  });
  return { main, strip };
}
