import { useEffect, useState } from "react";

/** Call chalne tak seconds ginta hai; call rukne par aakhri value dikhti rehti hai. */
export function useCallTimer(running) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!running) return;
    const startedAt = Date.now();
    const id = setInterval(() => setSeconds(Math.floor((Date.now() - startedAt) / 1000)), 500);
    return () => clearInterval(id);
  }, [running]);
  return seconds;
}
