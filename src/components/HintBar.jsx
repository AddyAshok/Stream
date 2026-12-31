import { useState } from "react";
import { STR } from "../strings.js";

function wasClosed(storageKey) {
  try {
    return sessionStorage.getItem(storageKey) === "1";
  } catch {
    return false;
  }
}

/** Small tip with an X. Closing it lasts for this session. */
export default function HintBar({ storageKey, children }) {
  const [closed, setClosed] = useState(() => wasClosed(storageKey));

  function close() {
    setClosed(true);
    try {
      sessionStorage.setItem(storageKey, "1");
    } catch {
      // Storage is blocked: it stays closed until the page is refreshed.
    }
  }

  if (closed) return null;
  return (
    <p className="hint-bar" role="status">
      <span>{children}</span>
      <button className="btn small" type="button" aria-label={STR.common.close} onClick={close}>X</button>
    </p>
  );
}
