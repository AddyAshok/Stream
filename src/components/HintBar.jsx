import { useState } from "react";
import { STR } from "../strings.js";

function wasClosed(storageKey) {
  try {
    return sessionStorage.getItem(storageKey) === "1";
  } catch {
    return false;
  }
}

/** Small tip with an X. Closing it lasts for this session, or is up to onClose when that is given. */
export default function HintBar({ storageKey, onClose, children }) {
  const [closed, setClosed] = useState(() => !onClose && wasClosed(storageKey));

  function close() {
    if (onClose) return onClose();
    setClosed(true);
    try {
      sessionStorage.setItem(storageKey, "1");
    } catch {
      // Storage is blocked: it stays closed until the page is refreshed.
    }
  }

  if (closed) return null;
  return (
    <p className="hint-bar" role="status" style={onClose && { pointerEvents: "none" }}>
      <span>{children}</span>
      <button className="btn small" type="button" aria-label={STR.common.close} style={onClose && { pointerEvents: "auto" }} onClick={close}>X</button>
    </p>
  );
}
