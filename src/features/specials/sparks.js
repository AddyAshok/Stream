const COLORS = ["#ffc83d", "#ff7a6b", "#35d6f5", "#7df0b5", "#a970ff", "#ffffff"]; // gold, coral, cyan, mint, violet, white
const MAX_AT_ONCE = 40;
const MAX_WAITING = 60;
const between = (low, high) => low + Math.random() * (high - low);

/** Colored pieces that rise from the middle of the stage and fall down turning. Large bursts come in two waves, so there are never too many. */
export function createSparks() {
  const flying = new Set();
  let waiting = [];

  function launch({ layer, x, y, height }) {
    const piece = document.createElement("i");
    const size = between(7, 13);
    Object.assign(piece.style, { left: `${x}px`, top: `${y}px`, width: `${size}px`, height: `${size * between(0.5, 1)}px`, background: COLORS[Math.floor(Math.random() * COLORS.length)], borderRadius: Math.random() < 0.4 ? "50%" : "2px" });
    layer.append(piece);
    const across = between(-0.55, 0.55) * height;
    const up = between(0.2, 0.5) * height;
    const down = between(0.3, 0.55) * height;
    const turn = between(-720, 720);
    const at = (dx, dy, part) => `translate(${across * dx}px, ${dy}px) rotate(${turn * part}deg)`;
    const animation = piece.animate(
      [
        { transform: at(0, 0, 0), opacity: 1, easing: "cubic-bezier(0.1, 0.7, 0.4, 1)" },
        { transform: at(0.6, -up, 0.4), opacity: 1, offset: 0.4, easing: "cubic-bezier(0.5, 0, 0.9, 0.6)" },
        { transform: at(1, down, 1), opacity: 0 },
      ],
      { duration: between(1100, 1700), delay: between(0, 150), fill: "both" },
    );
    flying.add(animation);
    animation.onfinish = animation.oncancel = () => {
      flying.delete(animation);
      piece.remove();
      if (waiting.length && layer.isConnected) launch(waiting.shift());
    };
  }

  return {
    burst(count, place) {
      for (let i = 0; i < count; i++) {
        if (flying.size < MAX_AT_ONCE) launch(place);
        else if (waiting.length < MAX_WAITING) waiting.push(place);
      }
    },
    clear() {
      waiting = [];
      [...flying].forEach((animation) => animation.cancel());
    },
  };
}
