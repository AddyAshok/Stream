import { cleanLevel } from "../ar/list.js";

/**
 * Two packs of looks: "enhance" and "natural". The drawing of each is in shaders.js, its small picture in public/looks.
 * area: part of the picture it works on, found with the face or person finder. Without a finder the same
 * look is used gently on the whole picture ("Basic").
 * low: also on weak devices. start: intensity when chosen. At 100 each look reaches its limit, which is in the shader.
 */
const PACKS_RAW = {
  enhance: ["Enhance pack", [
    ["Cinematic and gradient", { start: 60, low: true }, [
      ["teal", "Teal and orange"], ["golden", "Golden hour"], ["moody", "Moody blue"], ["fade", "Film fade"], ["film", "Vintage film"],
      ["vignette", "Vignette"], ["tint", "Gradient tint"], ["duotone", "Duotone"], ["bloom", "Light bloom"], ["leak", "Light leak"],
    ]],
    ["Skin tone", { start: 35, low: true, area: "skin" }, [
      ["glow", "Natural glow"], ["even", "Even skin tone"], ["warmth", "Healthy warmth"], ["cool", "Cool balance"], ["clarity", "Soft clarity"],
      ["brighten", "Brighten face"], ["tan", "Warm tan"], ["porcelain", "Porcelain"], ["deep", "Deep tone balance"], ["matte", "Matte skin"],
    ]],
  ]],
  natural: ["Natural pack 2", [
    ["Light and color", { start: 50 }, [
      ["exposure", "Auto exposure", { low: true }], ["balance", "Auto white balance", { low: true }], ["shadows", "Shadow lift"], ["highlights", "Highlight recovery"],
      ["dehaze", "Dehaze"], ["vibrance", "Natural vibrance", { low: true }], ["accuracy", "Color accuracy", { low: true }], ["hdr", "Gentle HDR tone", { low: true }],
      ["steady", "Reduced flicker"],
    ]],
    ["Detail", { start: 50 }, [
      ["sharpen", "Natural sharpening"], ["denoise", "Noise reduction"], ["backblur", "Soft background blur", { area: "person" }], ["hair", "Hair edge clean", { area: "person" }],
    ]],
    ["Face", { start: 40 }, [
      ["eyeclarity", "Eye clarity", { area: "eyes" }], ["undereye", "Under-eye softening", { area: "undereye" }],
      ["lips", "Natural lip tone", { area: "lips", start: 30 }], ["whites", "Teeth and eye whites", { area: "whites" }],
    ]],
  ]],
};

export const PACKS = Object.fromEntries(Object.entries(PACKS_RAW).map(([pack, [name, groups]]) => [pack, {
  name,
  groups: groups.map(([title, shared, looks]) => ({ name: title, looks: looks.map(([id, label, own]) => ({ id, pack, name: label, area: "", low: false, ...shared, ...own })) })),
}]));
export const PACK_IDS = Object.keys(PACKS);
const ALL = new Map(PACK_IDS.flatMap((pack) => PACKS[pack].groups.flatMap((g) => g.looks)).map((look) => [look.id, look]));
/** The look, or null; with pack only when it belongs to that one. */
export const lookOf = (id, pack) => (ALL.has(id) && (!pack || ALL.get(id).pack === pack) ? ALL.get(id) : null);

/** For "Gradient tint"; the host picks two. */
export const TINTS = [
  ["Gold", "#f2b04a"], ["Rose", "#ef6f8e"], ["Violet", "#8d6bf0"], ["Blue", "#3f8cf0"], ["Teal", "#2bb8ab"], ["Green", "#6fbf5f"],
];
export const cleanTints = (tints) => [0, 1].map((i) => (TINTS[tints?.[i]] ? Number(tints[i]) : [0, 2][i]));
export const thumbnailUrl = (id) => new URL(`looks/${id}.webp`, document.baseURI).href;

export const NO_LOOKS = { isOff: false, isHeld: false, tints: cleanTints(), chosen: Object.fromEntries(PACK_IDS.map((pack) => [pack, null])) };
/** What the host's app says about my looks (see rules.js), checked. */
export const cleanLookAccess = (raw) => ({
  isOff: raw?.isOff === true,
  isHeld: raw?.isHeld === true,
  tints: cleanTints(raw?.tints),
  chosen: Object.fromEntries(PACK_IDS.map((pack) => {
    const look = raw?.chosen?.[pack];
    return [pack, lookOf(look?.id, pack) ? { id: look.id, level: cleanLevel(look.level) } : null];
  })),
});
