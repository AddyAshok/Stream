import { createChoiceRules } from "../../lib/choiceRules.js";
import { isFilter } from "./list.js";

/**
 * Who may use filters. Every app draws only the filters in the host's member list, so an edited app
 * cannot put a filter on anyone.
 */
export function createFilterRules(room, findInvite) {
  const rules = createChoiceRules({ key: "filter", permission: "mayFilter", isKnown: isFilter, findInvite });
  return {
    ...rules,
    setInRecording: (isOn) => (room.filtersInRecording = isOn),
    forHost: (people) => ({ inRecording: room.filtersInRecording !== false, people: rules.forHost(people) }),
  };
}
