import { useEffect, useState } from "react";
import { deviceType } from "../lib/device.js";

const orientation = () => window.screen?.orientation;

/** Some tablets call themselves phones, so the size of the screen counts too. */
const isPhone = () => deviceType() === "mobile" && Math.min(window.screen.width, window.screen.height) < 600;

/** True only when every sign says upright. Without any way to tell, false: then there is no tip. */
function isUpright() {
  const type = orientation()?.type;
  if (type ? type.startsWith("landscape") : !window.matchMedia || window.matchMedia("(orientation: landscape)").matches) return false;
  return window.innerHeight > window.innerWidth;
}

/**
 * The "Rotate your phone" tip, and nothing else: the video layout has its own useLandscape.js.
 * isActive: the call is running. Closing it lasts for this call; joining again starts fresh,
 * because the call screen is then a new one.
 */
export function useRotateTip(isActive) {
  const [upright, setUpright] = useState(isUpright);
  const [isClosed, setIsClosed] = useState(false);
  const isNeeded = isActive && !isClosed && isPhone();

  useEffect(() => {
    if (!isNeeded) return;
    const update = () => setUpright(isUpright());
    update();
    // Browsers differ in which of these they send after a turn, and iPhones resize a moment later.
    const sources = [
      orientation()?.addEventListener ? [orientation(), "change"] : [window, "orientationchange"],
      [window, "resize"],
      ...(window.visualViewport ? [[window.visualViewport, "resize"]] : []),
    ];
    sources.forEach(([target, event]) => target.addEventListener(event, update));
    return () => sources.forEach(([target, event]) => target.removeEventListener(event, update));
  }, [isNeeded]);

  return { isShown: isNeeded && upright, close: () => setIsClosed(true) };
}
