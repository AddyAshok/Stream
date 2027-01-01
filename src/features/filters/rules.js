import { isFilter } from "./list.js";

/**
 * Who may use filters. This runs in the host's app, which is the server of the call: it keeps
 * everyone's filter and sends it out with the member list. Every other app draws only what is in that
 * list, so an edited app cannot put a filter on anyone. Permissions are saved with the invite.
 */
export function createFilterRules(room, findInvite) {
  const isAllowed = (person) => findInvite(person.token)?.mayFilter === true;
  const mayUse = (person) => person.isHost === true || isAllowed(person);
  const allow = (person, isOn) => {
    const invite = findInvite(person.token);
    if (!invite) return;
    invite.mayFilter = isOn;
    if (!isOn) person.filter = ""; // does not come back by itself when allowed again
  };
  return {
    mayUse,
    allow,
    /** The filter everyone sees on this person. */
    of: (person) => (mayUse(person) && person.filter) || "",
    /** false: refused. */
    choose(person, id) {
      if (!isFilter(id) || !mayUse(person)) return false;
      person.filter = id;
      return true;
    },
    setInRecording: (isOn) => (room.filtersInRecording = isOn),
    /** For the host's panel. people: joined participants. */
    forHost: (people) => ({ inRecording: room.filtersInRecording !== false, people: people.map((p) => ({ id: p.id, name: p.name, isAllowed: isAllowed(p) })) }),
  };
}
