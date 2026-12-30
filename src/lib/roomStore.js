import { readStore, writeStore } from "./utils.js";

/**
 * Interviewer ke browser mein room ka record: status, start time aur invites.
 * Isse interviewer ke refresh karne par meeting aur invites bache rehte hain.
 */
export function loadRoom(roomId) {
  try {
    const room = JSON.parse(readStore(`room-${roomId}`));
    if (Array.isArray(room?.invites)) return room;
  } catch {
    // Naya room ya kharab data: khaali se shuru karo.
  }
  return { status: "waiting", startedAt: null, invites: [] };
}

export const saveRoom = (roomId, room) => writeStore(`room-${roomId}`, JSON.stringify(room));
