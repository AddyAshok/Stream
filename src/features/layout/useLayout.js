import { useEffect, useRef, useState } from "react";
import { frameFrom, savedFrame } from "./frame.js";
import { cleanSizes, equalShares, sharesFor, sizeOf, withSize } from "./shares.js";

const peopleOf = (tiles) => tiles.filter((t) => !t.isScreen);
const keysOf = (tiles) => tiles.map((t) => t.key);

function readOwn(storageKey) {
  try {
    const own = JSON.parse(sessionStorage.getItem(storageKey)) || {};
    return { sizes: cleanSizes(own.sizes), hidden: Array.isArray(own.hidden) ? own.hidden.filter((key) => typeof key === "string") : [] };
  } catch {
    return { sizes: {}, hidden: [] };
  }
}

/**
 * Tile sizes and hidden tiles. The host changes the room's layout, which is also what the recordings
 * use. A participant changes only their own view, which stays in this tab and is never sent.
 * tiles: everyone and the shared screens. isCapturing: the host's screen is being recorded, so it
 * shows exactly the recording.
 */
export function useLayout({ roomId, isHost, tiles, room, actions, isCapturing, isGrid }) {
  const storageKey = `layout-${roomId}`;
  const [own, setOwn] = useState(() => readOwn(storageKey));
  const [draft, setDraft] = useState(null); // while a divider is dragged: { [key]: share }
  const [frameDraft, setFrameDraft] = useState(null); // while a side is dragged in the preview
  const [message, setMessage] = useState(""); // for screen readers
  useEffect(() => {
    if (isHost) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(own));
    } catch {
      // Storage is blocked: the layout lasts until the page is refreshed.
    }
  }, [isHost, storageKey, own]);

  const hidden = isHost ? room.hidden : own.hidden;
  const isHidden = (tile) => hidden.includes(tile.key);
  const kept = tiles.filter((t) => !isHidden(t));
  // An empty recording stays empty; an empty screen of my own would only be confusing.
  const shown = isHost ? (isCapturing ? kept : tiles) : kept.length ? kept : tiles;

  function arrange(list) {
    const people = peopleOf(list);
    const keys = keysOf(people);
    const everyone = keysOf(peopleOf(tiles));
    const isDrafted = draft && keys.length === Object.keys(draft).length && keys.every((key) => key in draft);
    // My own sizes win over the host's shared ones.
    const shares = isDrafted
      ? keys.map((key) => draft[key])
      : isHost
        ? sharesFor(room.sizes, keys, everyone)
        : sharesFor(own.sizes, keys) || (room.shared ? sharesFor(room.sizes, keys) : null);
    return { shares, sharesById: shares && Object.fromEntries(people.map((t, i) => [t.id, shares[i]])), isFull: isHost && list !== tiles && keys.length < everyone.length };
  }
  const view = arrange(shown);
  const people = peopleOf(shown);
  const shares = view.shares || equalShares(people.length);

  // ---- The 16:9 video, host only ----
  const recorded = arrange(kept);
  const inVideo = peopleOf(kept);
  const videoKeys = keysOf(inVideo);
  const ownFrame = isHost ? frameDraft || savedFrame(room.frames, videoKeys, keysOf(peopleOf(tiles))) : null;
  const saveFrame = (frame) => {
    setFrameDraft(null);
    actions.setVideoFrame(videoKeys.length, frame);
  };
  const joinedKeys = videoKeys.join();
  useEffect(() => setFrameDraft(null), [joinedKeys]); // someone came or left during a drag
  const latest = useRef();
  latest.current = { people, count: people.length };

  function save(list) {
    const sizes = Object.fromEntries(latest.current.people.map((t, i) => [t.key, list[i]]));
    setDraft(null);
    if (isHost) actions.setLayoutSizes(people.length, sizes);
    else setOwn((old) => ({ ...old, sizes: { ...old.sizes, [people.length]: sizes } }));
  }

  return {
    isHost,
    tiles,
    shown,
    view,
    shares,
    recorded: { tiles: kept, ...recorded, frame: ownFrame },
    /** The host's layout of the 16:9 video; see frame.js. */
    video: {
      people: inVideo,
      canEdit: isHost && isGrid && inVideo.length > 1 && videoKeys.every(Boolean),
      isOwn: Boolean(ownFrame),
      frame: ownFrame || frameFrom(videoKeys, recorded.shares),
      shares: recorded.shares,
      isFull: recorded.isFull,
      drag: setFrameDraft,
      save: saveFrame,
      reset: () => saveFrame(frameFrom(videoKeys, null)),
    },
    hiddenTiles: tiles.filter((t) => !shown.includes(t)),
    canResize: isGrid && people.length > 1 && people.every((t) => t.key),
    message,
    isHidden,
    /** The last tile cannot be hidden. */
    canHide: (tile) => Boolean(tile.key) && (isHidden(tile) || kept.length > 1),
    sizeOf: (tile) => (people.includes(tile) ? sizeOf(shares[people.indexOf(tile)], people.length) : ""),
    drag: (list) => setDraft(Object.fromEntries(people.map((t, i) => [t.key, list[i]]))),
    save,
    setSize(tile, size) {
      save(withSize(shares, people.indexOf(tile), size));
      setMessage(`${tile.name}: ${size} size`);
    },
    setHidden(tile, isOn) {
      const name = tile.isScreen ? `${tile.name}'s screen` : tile.name;
      if (isHost) actions.setTileHidden(tile.key, isOn, name);
      else setOwn((old) => ({ ...old, hidden: isOn ? [...old.hidden.filter((k) => k !== tile.key), tile.key] : old.hidden.filter((k) => k !== tile.key) }));
      const where = isHost ? "the recording" : "your view";
      setMessage(isOn ? `${name} is hidden from ${where}` : `${name} is shown in ${where}`);
    },
    showAll() {
      setOwn((old) => ({ ...old, hidden: [] }));
      setMessage("All tiles are shown");
    },
    reset() {
      setDraft(null);
      const counts = [people.length, peopleOf(tiles).length];
      if (isHost) counts.forEach((count) => actions.setLayoutSizes(count, null));
      else setOwn((old) => ({ ...old, sizes: { ...old.sizes, [people.length]: undefined } }));
      setMessage("Layout is back to normal");
    },
    setOption: (option, isOn) => actions.setLayoutOption(option, isOn),
  };
}
