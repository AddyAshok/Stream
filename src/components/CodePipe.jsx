import { memo } from "react";
import { tileTheme } from "../lib/tileThemes.js";

const MIN_LENGTH = 440; // characters; longer than the widest tile

/** Hollow pipe around a tile, with that person's own characters flowing clockwise. Decoration only. */
export default memo(function CodePipe({ color }) {
  const { text } = tileTheme(color);
  const half = text.repeat(Math.ceil(MIN_LENGTH / text.length));
  return ["top", "right", "bottom", "left"].map((side) => (
    // Two equal halves make the loop seamless.
    <div key={side} className={`code-pipe ${side}`} aria-hidden="true"><span data-code={half + half} /></div>
  ));
});
