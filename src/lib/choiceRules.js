/**
 * Something a person puts on their own video, which the host allows per person: filters and backgrounds.
 * This runs in the host's app, which is the server of the call: it keeps everyone's choice and sends it
 * out with the member list, where a choice that is not allowed never appears.
 * key: the name in a person's entry. permission: the name in the saved invite. isKnown(id): "" means nothing.
 */
export function createChoiceRules({ key, permission, isKnown, findInvite }) {
  const isAllowed = (person) => findInvite(person.token)?.[permission] === true;
  const mayUse = (person) => person.isHost === true || isAllowed(person);
  return {
    mayUse,
    allow(person, isOn) {
      const invite = findInvite(person.token);
      if (!invite) return;
      invite[permission] = isOn;
      if (!isOn) person[key] = ""; // does not come back by itself when allowed again
    },
    /** What everyone sees on this person. */
    of: (person) => (mayUse(person) && person[key]) || "",
    /** false: refused. */
    choose(person, id) {
      if (!isKnown(id) || !mayUse(person)) return false;
      person[key] = id;
      return true;
    },
    /** For the host's panel. people: joined participants. */
    forHost: (people) => people.map((p) => ({ id: p.id, name: p.name, isAllowed: isAllowed(p) })),
  };
}
