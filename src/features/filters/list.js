/** Every filter. effect: changes the whole picture on the graphics chip (effect.js). extra: drawn on top (extras.js). */
export const FILTERS = [
  { id: "sunglasses", name: "Sunglasses", extra: "still" },
  { id: "hat", name: "Party hat", extra: "still" },
  { id: "cartoon", name: "Cartoon", effect: 1 },
  { id: "vintage", name: "Vintage", effect: 2 },
  { id: "bw", name: "Black and White", effect: 3 },
  { id: "neon", name: "Neon", effect: 4 },
  { id: "blur", name: "Blur background" }, // blurred on the person's own device: see blurBackground.js
  { id: "confetti", name: "Confetti", extra: "moving" },
  { id: "snow", name: "Snow", extra: "moving" },
  { id: "sparkle", name: "Sparkle", extra: "moving" },
];
const BY_ID = new Map(FILTERS.map((filter) => [filter.id, filter]));

/** "" means no filter. */
export const isFilter = (id) => id === "" || BY_ID.has(id);
export const filterOf = (id) => BY_ID.get(id);
/** The blurred sides of an upright phone video follow these too. */
export const coversSides = (id) => id === "bw" || id === "vintage";
