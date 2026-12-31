import { readStore, writeStore } from "./utils.js";

/**
 * The room's record in the interviewer's browser: status, start time and invites.
 * With it, the meeting and the invites survive a refresh by the interviewer.
 */
export function loadRoom(roomId) {
  try {
    const room = JSON.parse(readStore(`room-${roomId}`));
    if (Array.isArray(room?.invites)) return room;
  } catch {
    // New room or damaged data: start empty.
  }
  return { status: "waiting", startedAt: null, invites: [] };
}

export const saveRoom = (roomId, room) => writeStore(`room-${roomId}`, JSON.stringify(room));
