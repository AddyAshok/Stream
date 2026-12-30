import { useEffect, useState } from "react";

const fullscreenElement = () => document.fullscreenElement || document.webkitFullscreenElement || null;

/**
 * Full screen for one element. Uses the Fullscreen API; where that is missing or refused
 * (iPhone Safari), the element covers the whole page with CSS instead (isCovering).
 */
export function useFullView(ref) {
  const [isNative, setIsNative] = useState(false);
  const [isCovering, setIsCovering] = useState(false);

  useEffect(() => {
    const onChange = () => setIsNative(Boolean(ref.current) && fullscreenElement() === ref.current);
    document.addEventListener("fullscreenchange", onChange);
    document.addEventListener("webkitfullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      document.removeEventListener("webkitfullscreenchange", onChange);
    };
  }, [ref]);

  useEffect(() => {
    if (!isCovering) return;
    const onKeyDown = (e) => e.key === "Escape" && setIsCovering(false);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isCovering]);

  // Call only from a click: browsers refuse full screen without one.
  async function toggle() {
    if (isCovering) return setIsCovering(false);
    if (isNative) return (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    const element = ref.current;
    const request = element.requestFullscreen || element.webkitRequestFullscreen;
    try {
      if (!request) throw new Error("Fullscreen API missing");
      await request.call(element);
    } catch {
      setIsCovering(true);
    }
  }

  return { isFull: isNative || isCovering, isCovering, toggle };
}
