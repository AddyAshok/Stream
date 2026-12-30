/** How a phone user's video sits in its 16:9 tile. The first one is the default. */
export const FIT_MODES = ["blur", "letterbox", "crop"];
export const cleanFit = (mode) => (FIT_MODES.includes(mode) ? mode : "blur");

/**
 * The look of one tile, shared by the screen and the recording:
 * "cover" (one layer, fills the tile), "blur" (blurred copy behind the full picture) or
 * "letterbox" (full picture on black). Laptops are always "cover". A phone held
 * sideways (tile.landscape) fills its tile too, whatever its fit mode. size is null until the
 * first video frame.
 */
export function tileLook(tile, size, canBlur = true) {
  if (tile.deviceType !== "mobile" || tile.landscape || tile.fit === "crop") return "cover";
  if (tile.fit === "letterbox") return "letterbox";
  const isUpright = !size || size.height > size.width;
  if (!isUpright) return "cover";
  return canBlur ? "blur" : "letterbox";
}
