import { createId } from "../../lib/utils.js";
import { cleanFrames } from "./frame.js";
import { cleanSizes } from "./shares.js";

const MAX_LOG = 200;
const cleanHidden = (hidden) => (Array.isArray(hidden) ? hidden.filter((key) => typeof key === "string" && key.length < 60).slice(0, 50) : []);

/**
 * The host's layout, saved with the room so a refresh keeps it. People are known by `key`, which stays
 * the same when they reconnect. Only the host's app can change it: participants have no message for it.
 * The log of tiles taken out of the recording is only in memory, for this call.
 */
export function createLayoutRules(room) {
  const old = room.layout || {};
  const layout = { sizes: cleanSizes(old.sizes), frames: cleanFrames(old.frames), hidden: cleanHidden(old.hidden), hiddenAudio: old.hiddenAudio === true, shared: old.shared === true };
  room.layout = layout;
  let log = [];
  return {
    forHost: () => ({ ...layout, log }),
    /** The sizes go out only while they are shared. The rest is not shown to participants. */
    forEveryone: () => ({ shared: layout.shared, sizes: layout.shared ? layout.sizes : {}, hidden: layout.hidden, hiddenAudio: layout.hiddenAudio }),
    setSizes(count, sizes) {
      const next = { ...layout.sizes };
      if (sizes) next[count] = sizes;
      else delete next[count];
      layout.sizes = cleanSizes(next);
      // The video follows whichever was changed last: the room or the preview.
      const { [count]: _, ...frames } = layout.frames;
      layout.frames = frames;
    },
    /** The host's own layout of the 16:9 video. It never goes to participants. */
    setFrame(count, frame) {
      layout.frames = cleanFrames({ ...layout.frames, [count]: frame });
    },
    setHidden(key, isHidden, name) {
      if (layout.hidden.includes(key) === isHidden) return;
      layout.hidden = isHidden ? [...layout.hidden, key] : layout.hidden.filter((k) => k !== key);
      log = [{ id: createId(12), name, isHidden, time: Date.now() }, ...log].slice(0, MAX_LOG);
    },
    setOption(option, isOn) {
      if (["hiddenAudio", "shared"].includes(option)) layout[option] = isOn === true;
    },
    forget() {
      log = [];
    },
  };
}

/** What a participant's app takes from the host. */
export const cleanShared = (layout) => ({ shared: layout?.shared === true, sizes: cleanSizes(layout?.sizes), hidden: cleanHidden(layout?.hidden), hiddenAudio: layout?.hiddenAudio === true });
export const NO_LAYOUT = { shared: false, sizes: {}, frames: {}, hidden: [], hiddenAudio: false, log: [] };
