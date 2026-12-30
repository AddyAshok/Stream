import { useEffect, useState } from "react";

/** Meeting shuru hone se ab tak ke seconds; meeting rukne par aakhri value dikhti rehti hai. */
export function useCallTimer(startedAt, running) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!running || !startedAt) return;
    const update = () => setSeconds(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
    update();
    const id = setInterval(update, 500);
    return () => clearInterval(id);
  }, [running, startedAt]);
  return seconds;
}
