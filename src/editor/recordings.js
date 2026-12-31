import { createId } from "../lib/utils.js";
import { deleteMedia, listMedia, listRoomMedia, saveMedia } from "./engine/db.js";

/** Copies of call recordings for the editor. The normal download happens as before, whatever happens here. */
const listeners = new Set();
let saving = 0;
const roomId = () => new URLSearchParams(window.location.search).get("r");
const tell = () => listeners.forEach((listener) => listener());

export async function keepRecording(blob, name, format) {
  saving += 1;
  tell();
  try {
    await saveMedia({ id: createId(12), owner: `room-${roomId()}`, kind: "video", name, format, blob, addedAt: Date.now() });
  } catch (err) {
    console.warn("The recording was downloaded, but not copied to the editor:", err);
  } finally {
    saving -= 1;
    tell();
  }
}

export const isSavingRecording = () => saving > 0;
export const roomRecordings = (id) => listMedia(`room-${id}`);
const KEEP_DAYS = 7;
/** Projects have their own copy and the file was downloaded, so old call copies only fill the disk. */
export async function dropOldRecordings() {
  const limit = Date.now() - KEEP_DAYS * 86400000;
  for (const media of await listRoomMedia()) if (media.addedAt < limit) await deleteMedia(media);
}

export function onRecordingsChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
