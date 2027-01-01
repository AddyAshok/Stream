import { createChoiceRules } from "../../lib/choiceRules.js";
import { isBackground } from "./list.js";

/**
 * Who may change their background, in the host's app. The background is put in before the video is
 * sent, so the clear room never leaves the computer. That is why a recording without backgrounds
 * needs everyone to send the normal camera: while it runs, nobody has one (isHeld).
 */
export function createBackgroundRules(room, findInvite) {
  const rules = createChoiceRules({ key: "background", permission: "mayChangeBackground", isKnown: isBackground, findInvite });
  const isInRecording = () => room.backgroundsInRecording !== false;
  return {
    ...rules,
    isHeld: (isRecording) => isRecording && !isInRecording(),
    setInRecording: (isOn) => (room.backgroundsInRecording = isOn),
    forHost: (people) => ({ inRecording: isInRecording(), people: rules.forHost(people) }),
  };
}
