/** What only the host can send. isLarge: more sparks. isShaking: the stage shakes. */
export const GROUPS = [
  { name: "Food", items: { pizza: ["🍕", "Pizza"], burger: ["🍔", "Burger"], sushi: ["🍣", "Sushi"], biryani: ["🍛", "Biryani"], cake: ["🎂", "Cake"] } },
  {
    name: "Celebrate",
    items: {
      crown: ["👑", "Crown"], trophy: ["🏆", "Trophy"], diamond: ["💎", "Diamond"], rocket: ["🚀", "Rocket"], fire: ["🔥", "On Fire"], star: ["⭐", "Star"],
      heart: ["❤️", "Heart"], applause: ["👏", "Applause"], party: ["🎉", "Party"], medal: ["🥇", "Gold Medal"], sparkle: ["✨", "Sparkle"],
    },
  },
  { name: "Surprise", items: { shocked: ["😱", "Shocked"], mindblown: ["🤯", "Mind Blown"], love: ["😍", "Love"], unicorn: ["🦄", "Unicorn"], surprise: ["🎁", "Surprise"] } },
];
const LARGE = ["crown", "trophy", "diamond", "rocket", "fire", "party", "medal", "unicorn"];
const SHAKING = ["shocked", "mindblown"];

export const SPECIALS = Object.fromEntries(
  GROUPS.flatMap(({ name, items }) => Object.entries(items).map(([id, [emoji, label]]) => [id, { emoji, label, isFood: name === "Food", isLarge: LARGE.includes(id), isShaking: SHAKING.includes(id) }])),
);

/** Messages come from another computer, so only known specials are shown. */
export const isSpecial = (id) => typeof id === "string" && Object.hasOwn(SPECIALS, id);

export const MIN_GAP_MS = 300;

// The call session reports specials here; SpecialEffects.jsx shows them.
const listeners = new Set();
export const showSpecial = ({ special, name }) => isSpecial(special) && listeners.forEach((fn) => fn({ ...SPECIALS[special], name: String(name || "").slice(0, 60) }));
export function onSpecial(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
