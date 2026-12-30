// Participants ki ginti -> columns, chaude (landscape) aur lambe (portrait) stage ke liye.
const LANDSCAPE = [1, 1, 2, 2, 2, 3, 3];
const PORTRAIT = [1, 1, 1, 1, 2, 2, 2];

/**
 * Tiles ko rows mein baant ta hai. Aakhri row mein kam tiles hon to wo chaude ho kar
 * poori row bharte hain, isliye khaali jagah nahi bachti.
 * Screen aur recording dono yahi layout use karte hain.
 */
export function tileLayout(count, isLandscape) {
  const columns = (isLandscape ? LANDSCAPE : PORTRAIT)[count] || 3;
  const rows = Math.ceil(count / columns);
  const lastRow = count - columns * (rows - 1);
  const tracks = columns * lastRow; // aisi ginti jo dono tarah ki row mein poori bat jaye
  const cells = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / columns);
    const span = row === rows - 1 ? columns : lastRow;
    return { row, start: (i % columns) * span, span };
  });
  return { rows, tracks, cells };
}
