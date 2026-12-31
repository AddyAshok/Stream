import { createId } from "../../lib/utils.js";

export const MODES = { host: "Only host can invite", selected: "Allow selected participants", all: "Allow all participants" };
export const CHANNELS = { whatsapp: "WhatsApp", email: "Email" }; // the ones in the activity list
const MAX_ACTIVITY = 100;

/**
 * Who may invite. This runs in the host's app, which is the server of the call. The mode is saved with
 * the room and a permission with that person's own invite, so a reload changes nothing. The activity
 * list is only in memory, and never has a phone number or email address: those are not sent at all.
 */
export function createInviteRules(room, findInvite) {
  let activity = [];
  if (!Object.hasOwn(MODES, room.inviteMode)) room.inviteMode = "host";

  const isAllowed = (person) => findInvite(person.token)?.mayInvite === true;
  const mayInvite = (person) => person.isHost || room.inviteMode === "all" || (room.inviteMode === "selected" && isAllowed(person));
  return {
    mayInvite,
    /** Everything for the host's popup. people: joined participants. */
    forHost: (people) => ({ mode: room.inviteMode, people: people.map((p) => ({ id: p.id, name: p.name, isAllowed: isAllowed(p) })), activity }),
    setMode(mode) {
      if (Object.hasOwn(MODES, mode)) room.inviteMode = mode;
    },
    /** Checks again, because the permission may have gone since the popup was opened. */
    record(person, channel) {
      if (!mayInvite(person) || !Object.hasOwn(CHANNELS, channel)) return false;
      const last = activity[0];
      if (last?.from === person.id && last.channel === channel && Date.now() - last.time < 1000) return false; // a double click
      activity = [{ id: createId(12), from: person.id, name: person.name, channel, time: Date.now() }, ...activity].slice(0, MAX_ACTIVITY);
      return true;
    },
    forget() {
      activity = [];
    },
  };
}
