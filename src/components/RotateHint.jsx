import { useEffect, useState } from "react";
import { deviceType } from "../lib/device.js";

const KEY = "rotate-hint-closed";
const isPortrait = () => window.matchMedia("(orientation: portrait)").matches;

function wasClosed() {
  try {
    return sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

/** Phones held upright only: suggests turning sideways. Closing it lasts for this session. */
export default function RotateHint() {
  const [portrait, setPortrait] = useState(isPortrait);
  const [closed, setClosed] = useState(wasClosed);

  useEffect(() => {
    const update = () => setPortrait(isPortrait());
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);

  function close() {
    setClosed(true);
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {
      // Storage is blocked: it stays closed until the page is refreshed.
    }
  }

  if (closed || !portrait || deviceType() !== "mobile") return null;
  return (
    <p className="rotate-hint" role="status">
      <span>Phone ko sideways karein for best view.</span>
      <button className="btn small" type="button" aria-label="Close" onClick={close}>X</button>
    </p>
  );
}
