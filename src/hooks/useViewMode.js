import { useEffect, useRef, useState } from "react";
import { STR } from "../strings.js";

const TOOLBAR_IDLE_MS = 3000;

/** Hide UI (focus mode), full screen, and the toolbar that Hide UI shows again on a tap or click. */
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
      // In full screen the browser takes Escape itself (no keydown arrives),
      // so leaving without the button means Escape: bring the UI back.
      if (!on && !exitedByButton.current) setFocus(false);
      exitedByButton.current = false;
    }
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [roomRef]);

  // Hide UI starts hidden. A tap, click or key shows everything for a moment; moving the mouse only
  // keeps it there. While recording 16:9, moving the mouse is enough, so Stop is easy to reach.
  useEffect(() => {
    if (!focus) return;
    let timer;
    let isAwake = false;
    function sleep() {
      isAwake = false;
      setToolbarAwake(false);
    }
    function wake() {
      isAwake = true;
      setToolbarAwake(true);
      clearTimeout(timer);
      timer = setTimeout(sleep, TOOLBAR_IDLE_MS);
    }
    const onMove = () => (isAwake || forceFocus) && wake();
    function onKeyDown(e) {
      if (e.key === "Escape") setFocus(false);
      else wake();
    }
    if (forceFocus) wake();
    else {
      document.activeElement?.blur(); // a focused button would keep the toolbar in sight
      sleep();
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [focus, forceFocus]);

  // Call only from a click handler: browsers refuse full screen without a user's click.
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
      onError(STR.useViewMode.theBrowserDidNotAllow);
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
