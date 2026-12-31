import { MIN_GAP_MS } from "./reactions.js";

const JITTER_MS = 80; // messages sent 300 ms apart can arrive a little closer together

/** Missing or damaged settings become the normal ones. */
const cleanSettings = (raw) => ({
  floating: raw?.floating !== false,
  chat: raw?.chat !== false,
  hostOnly: raw?.hostOnly === true,
  chatInRecording: raw?.chatInRecording === true,
});

/** What the host sent about me. isFloatingOff: off for everyone, not only for me. */
export const cleanAllowed = (raw) => ({ floating: raw?.floating !== false, chat: raw?.chat !== false, isFloatingOff: raw?.isFloatingOff === true });

/**
 * The host's app is the server, so this decides who may react. Settings are saved with the room;
 * a block is saved on the invite, so a reload does not get a participant out of it.
 */
export function createReactionRules(room, findInvite) {
  const nextAt = new WeakMap(); // person -> earliest time of the next reaction
  room.reactions = cleanSettings(room.reactions);

  const allowedFor = (person) => {
    const { floating, chat, hostOnly } = room.reactions;
    const mayReact = person.isHost || (!hostOnly && !findInvite(person.token)?.reactionsBlocked);
    return { floating: floating && mayReact, chat: chat && mayReact };
  };
  return {
    allowedFor,
    /** For the host's popup. people: joined participants. */
    forHost: (host, people) => ({
      ...allowedFor(host),
      settings: { ...room.reactions, people: people.map((p) => ({ id: p.id, name: p.name, isBlocked: Boolean(findInvite(p.token)?.reactionsBlocked) })) },
    }),
    /** mode: "floating" or "chat". Call once per reaction: it also counts for the rate limit. */
    accepts(person, mode) {
      if (!allowedFor(person)[mode]) return false;
      const now = Date.now();
      const due = nextAt.get(person) || 0;
      if (now < due - JITTER_MS) return false;
      nextAt.set(person, Math.max(now, due) + MIN_GAP_MS);
      return true;
    },
    change(patch) {
      room.reactions = cleanSettings({ ...room.reactions, ...patch });
    },
  };
}
