import { useEffect, useState } from "react";
import { BASE, poseAt, stillPose, visibleAt } from "./catalog.js";
import css from "./reactions.module.css";

const QUERY = "(prefers-reduced-motion: reduce)";
function useReducedMotion() {
  const [isReduced, setIsReduced] = useState(() => window.matchMedia(QUERY).matches);
  useEffect(() => {
    const media = window.matchMedia(QUERY);
    const update = () => setIsReduced(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return isReduced;
}

/** Reactions over the preview. Only transform and opacity change; cq units are a share of the picture. */
export default function ReactionsOverlay({ list, time }) {
  const isReduced = useReducedMotion();
  const shown = visibleAt(list, time);
  if (!shown.length) return null;
  return (
    <div className={css.overlay} aria-hidden="true">
      {shown.map((r) => {
        const { x, y, scale, rotation, alpha } = isReduced ? stillPose(r) : poseAt(r, Math.max(0, time - r.time));
        return (
          <span
            key={r.id}
            data-reaction={r.id}
            style={{ fontSize: `${(r.size / BASE) * 100}cqmin`, opacity: alpha, transform: `translate(${x * 100}cqw, ${y * 100}cqh) translate(-50%, -50%) rotate(${rotation}deg) scale(${scale})` }}
          >
            {r.emoji}
          </span>
        );
      })}
    </div>
  );
}
