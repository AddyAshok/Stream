import { useEffect, useRef, useState } from "react";

const read = (key) => {
  try {
    return sessionStorage.getItem(key) || "";
  } catch {
    return "";
  }
};

/**
 * Which tile this user has made large. Personal: it is kept in this tab only and never sent.
 * It resets when a screen share starts (so the screen is shown) and stops (back to the grid).
 */
export function useSpotlight(roomId, presenterId) {
  const key = `spotlight-${roomId}`;
  const [spotlightId, setSpotlightId] = useState(() => read(key));
  const lastPresenter = useRef(presenterId);

  useEffect(() => {
    if (lastPresenter.current === presenterId) return;
    lastPresenter.current = presenterId;
    setSpotlightId("");
  }, [presenterId]);

  useEffect(() => {
    try {
      sessionStorage.setItem(key, spotlightId);
    } catch {
      // Storage is blocked: the choice simply does not survive a refresh.
    }
  }, [key, spotlightId]);

  const toggle = (id) => setSpotlightId((current) => (current === id ? "" : id));
  return { spotlightId, toggle };
}
