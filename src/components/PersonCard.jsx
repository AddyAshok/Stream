import { useEffect, useState } from "react";

const SLOW_MS = 15000;

function initials(name) {
  const words = name.trim().split(/\s+/).map((word) => [...word][0] || "");
  return (words[0] + (words.length > 1 ? words[words.length - 1] : "")).toUpperCase();
}

/** Covers the video whenever there is no picture to show, so an old one never stays frozen. */
export default function PersonCard({ name, isCameraOff, isConnecting }) {
  const [isSlow, setIsSlow] = useState(false);
  useEffect(() => {
    setIsSlow(false);
    if (!isConnecting) return;
    const id = setTimeout(() => setIsSlow(true), SLOW_MS);
    return () => clearTimeout(id);
  }, [isConnecting]);

  return (
    <div className="tile-placeholder person-card">
      <span className="avatar" aria-hidden="true">{initials(name)}</span>
      {isCameraOff && <span className="sr-only">Camera is off</span>}
      {isConnecting && <span role="status">{isSlow ? "Weak connection, still trying..." : "Connecting..."}</span>}
    </div>
  );
}
