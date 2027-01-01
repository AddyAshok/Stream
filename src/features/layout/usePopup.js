import { isPhoneLayout } from "../mobile/useScreen.js";
import { useEffect, useLayoutEffect, useState } from "react";

/** A small window near a button: stays on screen, closes on Escape or a tap elsewhere, returns the focus. content: changes when the height does. */
export function usePopup({ ref, anchor, onClose, content }) {
  const [place, setPlace] = useState({ left: 0, top: 0, visibility: "hidden" });
  const focusable = () => [...ref.current.querySelectorAll("button:not(:disabled), input:not(:disabled), select:not(:disabled)")];

  useLayoutEffect(() => {
    const box = anchor.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = ref.current;
    const left = Math.max(8, Math.min(box.right - width, window.innerWidth - width - 8));
    const below = box.bottom + 6;
    const top = below + height < window.innerHeight - 8 ? below : Math.max(8, Math.min(box.top, window.innerHeight) - height - 6);
    setPlace({ left, top });
  }, [anchor, content]);

  useEffect(() => {
    if (place.visibility) return;
    focusable()[0]?.focus();
  }, [place.visibility]);
  useEffect(() => {
    const onPointerDown = (e) => {
      if (!ref.current?.contains(e.target) && !anchor.contains(e.target)) onClose();
    };
    // On phones the browser's bars and the keyboard change the height: that is no reason to close.
    const width = window.innerWidth;
    const onResize = () => (!isPhoneLayout() || window.innerWidth !== width) && onClose();
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("resize", onResize);
    };
  }, [anchor]);

  function close() {
    onClose();
    if (anchor.isConnected) anchor.focus();
  }
  function onKeyDown(e) {
    if (e.key === "Escape") {
      e.stopPropagation(); // Escape also brings the hidden UI back
      return close();
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step || e.target.tagName === "SELECT") return;
    e.preventDefault();
    const list = focusable();
    list[(list.indexOf(document.activeElement) + step + list.length) % list.length]?.focus();
  }
  return { place, close, onKeyDown };
}
