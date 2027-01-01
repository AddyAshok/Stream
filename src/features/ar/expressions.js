import { EYES } from "./contours.js";
import { pointOf } from "./face.js";

const COOLDOWN = 1600; // ms after a reaction
/** From on to off there is a gap, so a value at the limit does not start reactions again and again. */
const LIMITS = { smile: [0.5, 0.35], brows: [0.65, 0.5], wide: [1.28, 1.12] };

/** How open the eyes are, whatever the distance: height divided by width. */
function openness(face) {
  const gap = (a, b) => {
    const [p, q] = [pointOf(face, a), pointOf(face, b)];
    return Math.hypot(p[0] - q[0], p[1] - q[1]);
  };
  return EYES.reduce((sum, eye) => sum + gap(eye[4], eye[12]) / (gap(eye[0], eye[8]) || 1), 0) / 2;
}

/** Tells when an expression begins. check(face, shapes, now): true once per smile, wide look or raised brows. */
export function createExpressionWatch(kind) {
  const [on, off] = LIMITS[kind];
  let usual = 0; // this person's normal openness of the eyes
  let isShown = true; // an expression that is there from the start is not a reaction
  let last = -Infinity;
  return function check(face, shapes, now) {
    const score = Object.fromEntries(shapes.map((s) => [s.categoryName, s.score]));
    let value;
    if (kind === "smile") value = (score.mouthSmileLeft + score.mouthSmileRight) / 2;
    else if (kind === "brows") value = (score.browInnerUp + (score.browOuterUpLeft + score.browOuterUpRight) / 2) / 2;
    else {
      const open = openness(face);
      const isBlink = usual && open < usual * 0.7;
      // Learns quickly at first. Wide eyes change it only slowly, so they stay special.
      if (!isBlink) usual += usual ? (open - usual) * (open > usual * off ? 0.004 : 0.05) : open;
      value = open / usual;
    }
    const wasShown = isShown;
    isShown = value > (isShown ? off : on);
    if (wasShown || !isShown || now - last < COOLDOWN) return false;
    last = now;
    return true;
  };
}
