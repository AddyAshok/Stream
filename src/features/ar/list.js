/**
 * The AR filters; all drawings are our own.
 * mesh: "needs" the exact shape of the face, so a weak device does not get it; "better": uses it where
 * possible and otherwise a few points of the face. shader: see painter.js. start: intensity when chosen.
 */
const GROUPS = [
  ["Eyewear", { mesh: "better" }, [
    ["round", "Round glasses"], ["shades", "Sunglasses"], ["stars", "Star glasses"], ["hearts", "Heart glasses"],
  ]],
  ["Headwear", {}, [
    ["party", "Party hat"], ["crown", "Crown"], ["cat", "Cat ears"], ["bunny", "Bunny ears"], ["flowers", "Flower crown"],
  ]],
  ["Face masks and overlays", { mesh: "needs" }, [
    ["cartoon", "Cartoon mask", { shader: "cartoon" }], ["stripes", "Face paint stripes"], ["freckles", "Freckles"], ["frame", "Sticker frame", { mesh: "" }],
  ]],
  ["Stickers around the head", {}, [
    ["orbithearts", "Orbiting hearts"], ["orbitstars", "Orbiting stars"], ["sparkles", "Sparkles"],
  ]],
  ["Face shape", { mesh: "needs", start: 50 }, [
    ["jaw", "Slim jaw", { shader: "jaw" }], ["roundface", "Round face", { shader: "round" }], ["eyes", "Bigger eyes", { shader: "eyes" }], ["nose", "Smaller nose", { shader: "nose" }],
  ]],
  ["Beauty", { mesh: "needs", start: 35 }, [
    ["skin", "Soft skin", { shader: "skin" }], ["bright", "Bright eyes and teeth", { shader: "bright" }], ["tone", "Even skin tone", { shader: "tone", start: 25 }],
  ]],
  ["Expression reactions", { mesh: "needs" }, [
    ["smile", "Heart on smile", { when: "smile" }], ["wide", "Sparkles on wide eyes", { when: "wide" }], ["brows", "Burst on raised eyebrows", { when: "brows" }],
  ]],
];

export const AR_GROUPS = GROUPS.map(([name, shared, filters]) => ({
  name,
  filters: filters.map(([id, title, own]) => ({ id, name: title, group: name, mesh: "", start: 100, ...shared, ...own })),
}));
const ALL = new Map(AR_GROUPS.flatMap((g) => g.filters).map((f) => [f.id, f]));
export const arFilterOf = (id) => ALL.get(id) || null;
/** 0 to 100, whatever was sent. */
export const cleanLevel = (level) => Math.round(Math.min(100, Math.max(0, Number(level) || 0)));
