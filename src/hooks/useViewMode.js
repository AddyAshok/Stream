import { useEffect, useRef, useState } from "react";

const TOOLBAR_IDLE_MS = 3000;

/** Focus mode (UI chhupao), full screen, aur focus mode ka apne aap chhupne wala toolbar. */
export function useViewMode({ roomRef, forceFocus, onError }) {
  const [focusWanted, setFocus] = useState(false);
  const focus = focusWanted || forceFocus; // 16:9 recording always hides the UI
  const [fullscreen, setFullscreen] = useState(false);
  const [toolbarAwake, setToolbarAwake] = useState(true);
  const exitedByButton = useRef(false);

  useEffect(() => {
    let wasOn = false;
    function onChange() {
      // The shared screen can be full screen on its own; only the room itself counts here.
      const isNested = document.fullscreenElement && wasOn;
      const on = document.fullscreenElement === roomRef.current || Boolean(isNested);
      if (on === wasOn) return;
      wasOn = on;
      setFullscreen(on);
      // Full screen mein Escape browser khud kha leta hai (keydown nahi aata),
      // isliye button ke bina bahar aana = Escape, aur UI wapas lao.
      if (!on && !exitedByButton.current) setFocus(false);
      exitedByButton.current = false;
    }
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [roomRef]);

  // Focus mode mein mouse, tap ya keyboard se toolbar dikhao, phir thodi der baad chhupao.
  useEffect(() => {
    if (!focus) return;
    let timer;
    function wake() {
      setToolbarAwake(true);
      clearTimeout(timer);
      timer = setTimeout(() => setToolbarAwake(false), TOOLBAR_IDLE_MS);
    }
    function onKeyDown(e) {
      if (e.key === "Escape") setFocus(false);
      else wake();
    }
    wake();
    window.addEventListener("pointermove", wake);
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointermove", wake);
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [focus]);

  // Sirf click handler se chalao: browser user ke click ke bina full screen nahi deta.
  async function toggleFullscreen() {
    try {
      if (fullscreen) {
        exitedByButton.current = true;
        await document.exitFullscreen();
      } else {
        await roomRef.current.requestFullscreen();
      }
    } catch {
      exitedByButton.current = false;
      onError("The browser did not allow full screen. This feature does not work on iPhone.");
    }
  }

  return {
    focus,
    fullscreen,
    toolbarIdle: focus && !toolbarAwake,
    toggleFocus: () => setFocus((on) => !on),
    exitFocus: () => setFocus(false),
    toggleFullscreen,
  };
}
