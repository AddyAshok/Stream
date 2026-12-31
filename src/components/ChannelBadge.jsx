import { useLayoutEffect, useRef, useState } from "react";
import { badgeBox } from "../lib/channelBadge.js";

const ACTIONS_HEIGHT = 50; // the row of tile buttons at the top

/** The channel badge on one tile of the host's screen. Put it directly inside the tile (or the screen's picture area). */
export default function ChannelBadge({ badge, isCaptured }) {
  const ref = useRef(null);
  const [box, setBox] = useState(null);
  const place = useRef(null);
  place.current = () => {
    const parent = ref.current.parentElement;
    const rect = parent.getBoundingClientRect();
    const area = { x: 0, y: 0, width: parent.clientWidth, height: parent.clientHeight };
    if (!area.width || !area.height) return;
    const stage = isCaptured && parent.closest(".stage").getBoundingClientRect();
    const frame = stage ? { x: stage.left - rect.left - parent.clientLeft, y: stage.top - rect.top - parent.clientTop, width: stage.width, height: stage.height } : undefined;
    const labels = parent.querySelector(":scope > .tile-labels"); // the name label must stay free
    const next = badgeBox(area, badge, { bottom: labels ? area.height - labels.offsetTop : 0, frame });
    setBox((old) => (old && Object.keys(next).every((k) => Math.abs(old[k] - next[k]) < 0.5) ? old : next));
    // The tile's buttons move below a badge that is in their row.
    parent.style.setProperty("--badge-bottom", `${next.y + next.height + 6}px`);
  };

  useLayoutEffect(() => place.current()); // the tile may have moved without changing size
  useLayoutEffect(() => {
    const parent = ref.current.parentElement;
    const observer = new ResizeObserver(() => place.current());
    observer.observe(parent);
    return () => {
      observer.disconnect();
      parent.style.removeProperty("--badge-bottom");
    };
  }, []);

  return (
    <img
      ref={ref}
      className={`channel-badge ${box && box.y < ACTIONS_HEIGHT ? "in-top-row" : ""}`}
      src={badge.url}
      alt=""
      draggable={false}
      style={{ left: box?.x, top: box?.y, width: box?.width, height: box?.height, opacity: box ? badge.opacity / 100 : 0 }}
    />
  );
}
