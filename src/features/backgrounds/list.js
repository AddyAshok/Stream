/**
 * The scenes. Each has a picture in public/backgrounds (1280x720) and a small one in public/backgrounds/small,
 * with the same name. To add one: add both files and a line here. Only own or licensed pictures.
 */
export const SCENES = {
  sunset: "Sunset", ocean: "Ocean", forest: "Forest", mountains: "Mountains", snowfall: "Snowfall",
  desert: "Desert", galaxy: "Galaxy", aurora: "Aurora", blossom: "Blossom", rainy: "Rainy day",
  library: "Library", classroom: "Classroom", pastel: "Pastel", neongrid: "Neon grid", retro: "Retro",
  minimal: "Minimal grey", mint: "Mint", moonlight: "Moonlight", fireplace: "Fireplace", bokeh: "Bokeh",
  office: "Office", beach: "Beach", space: "Space", city: "City night",
};
/** "" means the normal camera. */
export const isBackground = (id) => id === "" || id === "blur" || Object.hasOwn(SCENES, id);

export const sceneUrl = (id) => new URL(`backgrounds/${id}.webp`, document.baseURI).href;
export const thumbnailUrl = (id) => new URL(`backgrounds/small/${id}.webp`, document.baseURI).href;
