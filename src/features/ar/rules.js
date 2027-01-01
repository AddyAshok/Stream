import { arFilterOf, cleanLevel } from "./list.js";

/**
 * Everyone's AR filter, in the host's app. Who may use one is the same list as for the other filters
 * (mayUse). The filter is put into the video before it is sent, so for a recording without filters
 * nobody has one while it runs (isHeld).
 */
export function createArRules(room, findInvite, mayUse) {
  const maxOf = (person) => (person.isHost ? 100 : cleanLevel(findInvite(person.token)?.arMax ?? 100));
  const isOff = () => room.arOff === true;
  /** { id, level } or null. */
  function of(person) {
    if (!person.ar || isOff() || !mayUse(person)) return null;
    return { id: person.ar.id, level: Math.min(person.ar.level, maxOf(person)) };
  }
  const isHeld = (isRecording) => isRecording && room.filtersInRecording === false;
  return {
    of,
    isHeld,
    /** id "": none. false: refused. */
    choose(person, id, level) {
      if (id === "") person.ar = null;
      else if (arFilterOf(id) && mayUse(person) && !isOff()) person.ar = { id, level: cleanLevel(level) };
      else return false;
      return true;
    },
    setMax(person, max) {
      const invite = findInvite(person.token);
      if (invite) invite.arMax = cleanLevel(max);
    },
    /** people: everyone, with the host. Their filters do not come back by themselves. */
    setOff(isNowOff, people) {
      room.arOff = isNowOff;
      if (isNowOff) people.forEach((person) => (person.ar = null));
    },
    forPerson: (person, isRecording) => ({ isOff: isOff(), isHeld: isHeld(isRecording), max: maxOf(person), chosen: of(person) }),
    /** For the host's panel. people: joined participants. */
    forHost: (people) => people.filter(mayUse).map((p) => ({ id: p.id, name: p.name, max: maxOf(p) })),
  };
}
