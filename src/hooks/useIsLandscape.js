import { useEffect, useState } from "react";

/** Element chauda hai ya lamba; resize aur phone ghumane par update hota hai. */
export function useIsLandscape(ref) {
  const [isLandscape, setIsLandscape] = useState(true);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      setIsLandscape(entry.contentRect.width >= entry.contentRect.height);
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);
  return isLandscape;
}
