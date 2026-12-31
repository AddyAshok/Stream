import { useSyncExternalStore } from "react";

// The same limits as in styles.css and mobile.css.
const PHONE = "(max-width: 759px), (max-height: 480px)";
const TOUCH = `${PHONE}, (pointer: coarse)`;

function useMedia(query) {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
  );
}

/** Phone layout: the short control bar, and popups as sheets from the bottom. */
export const usePhoneLayout = () => useMedia(PHONE);
export const isPhoneLayout = () => window.matchMedia(PHONE).matches;
/** Phones and tablets: one button per tile, with everything in its menu. */
export const useTouchLayout = () => useMedia(TOUCH);
