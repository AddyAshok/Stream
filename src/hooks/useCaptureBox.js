import { useLayoutEffect, useState } from "react";

const STEP = 4; // whole device pixels at every common screen scale; Chrome drops frames otherwise

function largestBox() {
  const unit = Math.floor(Math.min(window.innerWidth / 16, window.innerHeight / 9) / STEP) * STEP;
  const width = unit * 16;
  const height = unit * 9;
  const centre = (space) => Math.floor(space / 2 / STEP) * STEP;
  return { left: centre(window.innerWidth - width), top: centre(window.innerHeight - height), width, height };
}

/** While recording 16:9: the largest exact 16:9 area of the window. Otherwise undefined. */
export function useCaptureBox(isCapturing) {
  const [box, setBox] = useState();
  useLayoutEffect(() => {
    if (!isCapturing) return;
    const update = () => setBox(largestBox());
    update();
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("resize", update);
      setBox(undefined);
    };
  }, [isCapturing]);
  return box;
}
