import { useEffect, useRef, useState } from "react";

const CHECK_MS = 1000;
const FROZEN_MS = 3000;

/** Names of people whose video has not shown a new frame for 3 seconds (from getStats). */
export function useSlowVideos({ people, getDecodedFrames, enabled }) {
  const [names, setNames] = useState([]);
  const latest = useRef(people);
  latest.current = people;

  useEffect(() => {
    if (!enabled) return;
    const seen = new Map(); // peer id -> { frames, at }: the last time the count changed
    let isActive = true;

    async function check() {
      const decoded = (await getDecodedFrames()) || {};
      if (!isActive) return;
      const now = performance.now();
      const slow = latest.current.filter(({ id, isLocal, stream, videoOn }) => {
        if (isLocal || !stream || !videoOn) return seen.delete(id) && false;
        const last = seen.get(id);
        if (!last || last.frames !== decoded[id]) {
          seen.set(id, { frames: decoded[id], at: now });
          return false;
        }
        return now - last.at >= FROZEN_MS;
      });
      const next = slow.map((p) => p.name);
      setNames((old) => (old.join() === next.join() ? old : next));
    }
    const timer = setInterval(check, CHECK_MS);
    return () => {
      isActive = false;
      clearInterval(timer);
      setNames([]);
    };
  }, [enabled, getDecodedFrames]);
  return names;
}
