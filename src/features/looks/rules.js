import { cleanLevel } from "../ar/list.js";
import { cleanTints, lookOf, PACK_IDS } from "./list.js";

/**
 * Everyone's looks, in the host's app: at most one from each pack. Who may use them is the same list as
 * for the other filters (mayUse). They are put into the video before it is sent, so for a recording
 * without filters nobody has one while it runs (isHeld).
 */
export function createLookRules(room, mayUse) {
  const isOff = () => room.looksOff === true;
  /** { enhance, natural }: each { id, level } or null. */
  const of = (person) => Object.fromEntries(PACK_IDS.map((pack) => [pack, (!isOff() && mayUse(person) && person.looks?.[pack]) || null]));
  const isHeld = (isRecording) => isRecording && room.filtersInRecording === false;
  return {
    of,
    isHeld,
    /** id "": none. false: refused. */
    choose(person, pack, id, level) {
      if (!PACK_IDS.includes(pack)) return false;
      if (id !== "" && (!lookOf(id, pack) || !mayUse(person))) return false;
      person.looks = { ...person.looks, [pack]: id ? { id, level: cleanLevel(level) } : null };
      return true;
    },
    clear: (person) => (person.looks = null),
    /** Only hidden while off: everyone's looks are there again afterwards. */
    setOff: (isNowOff) => (room.looksOff = isNowOff),
    setTints: (tints) => (room.tints = cleanTints(tints)),
    forPerson: (person, isRecording) => ({ isOff: isOff(), isHeld: isHeld(isRecording), tints: cleanTints(room.tints), chosen: of(person) }),
    /** For the host's panel. people: joined participants. */
    forHost: (people) => people.map((p) => ({ id: p.id, name: p.name, isAllowed: mayUse(p), ...of(p) })),
  };
}
