/**
 * One theme per person, in the order people are in the meeting (up to 6). The page and the
 * recordings both use this list, so a person looks the same everywhere.
 *
 * solid: main color. ring: turning gradient. Every gradient ends on its first color, so it
 * repeats without a jump.
 */
const THEMES = [
  { /* gold and orange */ solid: "#f5a623", ring: ["#8a4b00", "#f5a623", "#ffe9b8", "#ff7a18"] },
  { /* emerald and lime */ solid: "#17c37b", ring: ["#064e3b", "#17c37b", "#d6ffe9", "#b6f000"] },
  { /* rose and orange */ solid: "#ff3d6e", ring: ["#7a0f33", "#ff3d6e", "#ffd3de", "#ff9a3d"] },
  { /* sapphire and cyan */ solid: "#2f7dff", ring: ["#0b2a7a", "#2f7dff", "#d5e6ff", "#00e0ff"] },
  { /* violet and pink */ solid: "#a04dff", ring: ["#3b0f80", "#a04dff", "#f0dfff", "#ff4fd8"] },
  { /* platinum and teal */ solid: "#c3ced6", ring: ["#3d464d", "#c3ced6", "#ffffff", "#5fd0c5"] },
];

export function tileTheme(index = 0) {
  const theme = THEMES[index % THEMES.length];
  const { solid, ring } = theme;
  const [, , light, accent] = ring;
  return {
    ...theme,
    edgeColors: [solid, accent, light, solid],
    ringColors: [...ring, ring[0]],
  };
}

/** The theme as CSS variables for a tile on the page. */
export function themeStyle(index) {
  const { solid, edgeColors, ringColors } = tileTheme(index);
  return {
    "--solid": solid,
    "--edge": edgeColors.join(", "),
    "--ring": ringColors.join(", "),
  };
}
