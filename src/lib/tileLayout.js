/**
 * Pure layout maths, shared by the screen and the recording canvas so both always match.
 * Every tile is 16:9 (except with two people, who get half the area each) and, within a view, every participant tile has exactly the same size.
 */
const RATIO = 16 / 9;

/** Largest 16:9 width that fits in a box. */
const fitWidth = (width, height) => Math.max(0, Math.floor(Math.min(width, height * RATIO)));

const STACK_BELOW = 600; // two people in an area narrower than this are stacked
const MIN_SIDE_BY_SIDE = 160; // three across would be too small to see on an upright phone

/**
 * Two people: each fills half of the area, whatever shape that gives. Side by side, or one above
 * the other on an upright phone, where side by side would leave two narrow strips.
 */
function halves(width, height, gap) {
  const isStacked = width < STACK_BELOW;
  const columns = isStacked ? 1 : 2;
  const rows = isStacked ? 2 : 1;
  const tileWidth = Math.max(0, (width - gap * (columns + 1)) / columns);
  const tileHeight = Math.max(0, (height - gap * (rows + 1)) / rows);
  const tiles = [0, 1].map((i) => ({
    x: gap + (isStacked ? 0 : i * (tileWidth + gap)),
    y: gap + (isStacked ? i * (tileHeight + gap) : 0),
    width: tileWidth,
    height: tileHeight,
    row: isStacked ? i + 1 : 1,
    column: isStacked ? 1 : i * 2 + 1,
  }));
  return { columns, rows, tileWidth, tileHeight, tiles };
}

/**
 * Equal grid. Two people get half each. Three sit side by side (stacked where
 * that would be too small); otherwise it picks the column count that gives the biggest tiles; on wide screens it prefers
 * side by side when that is nearly as big. An incomplete last row is centred, never stretched.
 */
export function gridLayout(count, width, height, gap) {
  if (!count) return { columns: 1, rows: 0, tileWidth: 0, tileHeight: 0, tiles: [] }; // everyone is hidden from the recording
  if (count === 2) return halves(width, height, gap);
  const options = Array.from({ length: count }, (_, i) => {
    const columns = i + 1;
    const rows = Math.ceil(count / columns);
    const tileWidth = fitWidth((width - gap * (columns + 1)) / columns, (height - gap * (rows + 1)) / rows);
    return { columns, rows, tileWidth };
  });
  const biggest = Math.max(...options.map((o) => o.tileWidth));
  const tolerance = width >= height ? 0.89 : 1;
  const [oneColumn] = options;
  const oneRow = options[count - 1];
  let choice = options.findLast((o) => o.tileWidth >= biggest * tolerance);
  if (count === 3) choice = oneRow.tileWidth >= MIN_SIDE_BY_SIDE ? oneRow : oneColumn;
  const { columns, rows, tileWidth } = choice;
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

/** The largest equal 16:9 boxes (plus header) that fit in an area, for the shared screens. */
function mainBlock(mains, width, height, gap, header) {
  const options = Array.from({ length: mains }, (_, i) => {
    const columns = i + 1;
    const rows = Math.ceil(mains / columns);
    const tileWidth = fitWidth((width - gap * (columns - 1)) / columns, (height - gap * (rows - 1)) / rows - header);
    const tileHeight = tileWidth / RATIO + header;
    return { columns, tileWidth, tileHeight, width: columns * tileWidth + gap * (columns - 1), height: rows * tileHeight + gap * (rows - 1) };
  });
  return options.reduce((a, b) => (b.tileWidth > a.tileWidth ? b : a));
}

const BELOW_IS_NICER = 1.2; // with a shared screen, people go below it unless that costs too much size

/** One strip arrangement: `lines` rows below the main tiles, or `lines` columns beside them. */
function stripOption(count, width, height, gap, header, beside, lines, mains) {
  const perLine = Math.max(1, Math.ceil(count / lines));
  const wanted = Math.max(width * 0.2, header ? 160 : 100); // beside a shared screen, faces must stay easy to see
  const stripWidth = beside
    ? fitWidth(wanted, (height - gap * (perLine + 1)) / perLine)
    : fitWidth(Math.min(wanted, (width - gap * (perLine + 1)) / perLine), height);
  const stripHeight = stripWidth / RATIO;
  const used = count ? lines * ((beside ? stripWidth : stripHeight) + gap) : 0;
  const block = beside
    ? mainBlock(mains, width - used - gap * 2, height - gap * 2, gap, header)
    : mainBlock(mains, width - gap * 2, height - used - gap * 2, gap, header);
  // Strip tiles under 90px are hard to read, so avoid them when another option exists.
  const score = block.tileWidth * (count && stripWidth < 90 ? 0.6 : 1) * (header && !beside ? BELOW_IS_NICER : 1);
  return { beside, perLine, stripWidth, stripHeight, used, block, score };
}

/**
 * Large main tiles (shared screens, or one spotlight) with the others in an equal-sized strip.
 * header: extra height for the label above a shared screen, so the picture itself stays 16:9.
 */
export function focusLayout(count, width, height, gap, header = 0, mains = 1) {
  const options = [true, false].flatMap((beside) =>
    [1, 2].map((lines) => stripOption(count, width, height, gap, header, beside, lines, mains)),
  );
  const best = options.reduce((a, b) => (b.score > a.score ? b : a));
  const { beside, perLine, stripWidth, stripHeight, used, block } = best;
  const left = (width - block.width - (beside ? used : 0)) / 2;
  const top = (height - block.height - (beside ? 0 : used)) / 2;
  const mainTiles = Array.from({ length: mains }, (_, i) => {
    const row = Math.floor(i / block.columns);
    const inRow = Math.min(block.columns, mains - row * block.columns);
    const indent = ((block.columns - inRow) * (block.tileWidth + gap)) / 2;
    return {
      x: left + indent + (i % block.columns) * (block.tileWidth + gap),
      y: top + row * (block.tileHeight + gap),
      width: block.tileWidth,
      height: block.tileHeight,
    };
  });
  const strip = Array.from({ length: count }, (_, i) => {
    const line = Math.floor(i / perLine);
    const inLine = Math.min(perLine, count - line * perLine);
    const index = i % perLine;
    const along = (size, tile) => (size - inLine * tile - (inLine - 1) * gap) / 2 + index * (tile + gap);
    return {
      x: beside ? left + block.width + gap + line * (stripWidth + gap) : along(width, stripWidth),
      y: beside ? along(height, stripHeight) : top + block.height + gap + line * (stripHeight + gap),
      width: stripWidth,
      height: stripHeight,
    };
  });
  return { mains: mainTiles, strip };
}
