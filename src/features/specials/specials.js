/**
 * What only the host can send. kind decides how SpecialEffects.jsx shows it:
 * "food", "badge", "storm", "rain", "dance" or "emotion".
 * emoji: for an emotion, the small symbols around the character. isLarge: more sparks. isShaking: the stage shakes.
 */
const group = (name, kind, items, extra = {}) => ({
  name,
  items: Object.entries(items).map(([id, [emoji, label, own]]) => ({ id, emoji, label, kind, isLarge: false, isShaking: false, ...extra, ...own })),
});
const large = { isLarge: true };
const shaking = { isShaking: true };

export const GROUPS = [
  group("Food", "food", { pizza: ["🍕", "Pizza"], burger: ["🍔", "Burger"], sushi: ["🍣", "Sushi"], biryani: ["🍛", "Biryani"], cake: ["🎂", "Cake"] }),
  group("Celebrate", "badge", {
    crown: ["👑", "Crown", large], trophy: ["🏆", "Trophy", large], diamond: ["💎", "Diamond", large], rocket: ["🚀", "Rocket", large], fire: ["🔥", "On Fire", large], star: ["⭐", "Star"],
    heart: ["❤️", "Heart"], applause: ["👏", "Applause"], party: ["🎉", "Party", large], medal: ["🥇", "Gold Medal", large], sparkle: ["✨", "Sparkle"],
  }),
  group("Surprise", "badge", { shocked: ["😱", "Shocked", shaking], mindblown: ["🤯", "Mind Blown", shaking], love: ["😍", "Love"], unicorn: ["🦄", "Unicorn", large], surprise: ["🎁", "Surprise"] }),
  group("Storms and rain", "", { storm: ["⛈️", "Storm", { kind: "storm" }], heavyrain: ["🌧️", "Heavy Rain", { kind: "rain" }] }),
  group("Dance", "dance", { danceboy: ["🕺", "Dancing Boy"], dancegirl: ["💃", "Dancing Girl"] }),
  group("Emotions", "emotion", {
    happy: ["✨", "Happy"], laugh: ["😂", "Laugh"], cry: ["💧", "Cry"], angry: ["💢", "Angry", shaking], sleepy: ["💤", "Sleepy"], thinking: ["💭", "Thinking"], cool: ["✨", "Cool"], wink: ["💖", "Wink"],
    kiss: ["💋", "Kiss"], wow: ["❗", "Wow"], adore: ["💖", "Adore"], blush: ["✨", "Blush"], sobbing: ["💧", "Sobbing"], scared: ["💨", "Scared"], confused: ["❓", "Confused"], sick: ["🤢", "Sick"],
    nervous: ["💦", "Nervous"], starstruck: ["⭐", "Star Struck"], yawn: ["💤", "Yawn"], smirk: ["✨", "Smirk"], shy: ["💖", "Shy"], eyeroll: ["💨", "Eye Roll"], proud: ["💯", "Proud"], rofl: ["😂", "ROFL"],
    thumbsup: ["👏", "Thumbs Up"], thumbsdown: ["💨", "Thumbs Down"], pray: ["✨", "Thanks"], facepalm: ["💥", "Facepalm"], devil: ["🔥", "Devil"], angel: ["⭐", "Angel"], sneeze: ["💨", "Sneeze"],
    strong: ["💥", "Strong"], bored: ["💤", "Bored"],
  }),
];

export const SPECIALS = Object.fromEntries(GROUPS.flatMap(({ items }) => items.map((item) => [item.id, item])));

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
