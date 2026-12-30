import { useEffect, useState } from "react";
import { deviceType } from "../lib/device.js";

const isSideways = () => deviceType() === "mobile" && window.matchMedia("(orientation: landscape)").matches;

/** True while this phone is held sideways. Always false on laptops. */
export function useLandscape() {
  const [landscape, setLandscape] = useState(isSideways);

  useEffect(() => {
    const query = window.matchMedia("(orientation: landscape)");
    const update = () => setLandscape(isSideways());
    query.addEventListener("change", update);
    window.addEventListener("orientationchange", update);
    window.addEventListener("resize", update);
    return () => {
      query.removeEventListener("change", update);
      window.removeEventListener("orientationchange", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  return landscape;
}
