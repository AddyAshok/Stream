import { useLayoutEffect } from "react";

/**
 * On phones the videos should fill what the bars leave free, so nobody has to scroll to see
 * everyone. Bars and banners change height, so measure them and hand the sum to the CSS.
 */
export function useStageHeight(roomRef) {
  useLayoutEffect(() => {
    const room = roomRef.current;
    function measure() {
      const bars = [...room.children].filter((el) => !el.classList.contains("room-body") && !["fixed", "absolute"].includes(getComputedStyle(el).position));
      room.style.setProperty("--bars", `${bars.reduce((sum, el) => sum + el.offsetHeight, 0)}px`);
    }
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }); // every render: a banner may have appeared
}
