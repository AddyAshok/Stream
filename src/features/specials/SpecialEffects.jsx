import { useEffect, useRef, useState } from "react";
import { playSound } from "../reactions/sound.js";
import { createSparks } from "./sparks.js";
import { onSpecial } from "./specials.js";
import css from "./specials.module.css";

const FOOD_MS = 3200;
const BADGE_MS = 3800;
const BANNER_MS = 2200;
const GLOW_MS = 1000;
const MAX_FLOATING = 60;

const isOnScreen = (box) => box.width > 0 && box.bottom > 60 && box.top < window.innerHeight - 60;

/** The videos I see now: their boxes, the stage around them and what can shake. */
function lookAtStage(hostId) {
  const stage = document.querySelector(".stage");
  const full = document.fullscreenElement?.closest(".tile") || document.querySelector(".tile.covering");
  const tiles = full ? [full] : [...stage.querySelectorAll(".tile")];
  const shown = tiles.map((tile) => ({ isHost: tile.dataset.id === hostId, box: tile.getBoundingClientRect() })).filter((t) => isOnScreen(t.box));
  const area = (full || stage).getBoundingClientRect();
  const isAway = !isOnScreen(area) || !shown.length; // a phone scrolled down to the chat
  const box = isAway ? new DOMRect(0, 0, window.innerWidth, window.innerHeight * 0.8) : area;
  return { target: full || stage, tiles: isAway ? [{ isHost: false, box }] : shown, box };
}

/**
 * Shows the host's specials to everyone. The layer lies over the stage, not in it, so recordings do not have it.
 * Place it in .room-body, not in .room: useStageHeight.js counts the children of .room as bars.
 * hostId: the host's tile. volume: 0 to 1, 0 when my sound is off. isPaused: the older 16:9 recording films this tab.
 */
export default function SpecialEffects({ hostId, volume, isPaused }) {
  const [floating, setFloating] = useState([]);
  const [glows, setGlows] = useState([]);
  const [banner, setBanner] = useState(null);
  const layerRef = useRef(null);
  const sparksRef = useRef(null);
  const nextId = useRef(0);
  const latest = useRef({});
  latest.current = { hostId, volume, isPaused };

  useEffect(() => {
    const sparks = createSparks();
    let bannerTimer = 0;
    const stop = onSpecial(({ emoji, label, isFood, isLarge, isShaking, name }) => {
      const now = latest.current;
      if (now.isPaused || !sparksRef.current) return;
      const isCalm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const { target, tiles, box } = lookAtStage(now.hostId);
      const id = nextId.current++;
      const added = tiles.map(({ box: tile }, i) => {
        const size = Math.max(44, Math.min(isFood ? 120 : 150, tile.width * 0.5, tile.height * (isFood ? 0.42 : 0.5)));
        const style = { left: tile.left + tile.width / 2, top: tile.bottom - size - 8, width: size, height: size, fontSize: size, "--rise": `${-Math.max(30, (tile.height - size) * 0.7)}px` };
        return { id: `${id}-${i}`, emoji, label, isFood, style };
      });
      setFloating((list) => [...list, ...added].slice(-MAX_FLOATING));
      setGlows(tiles.filter((t) => t.isHost).map(({ box: b }) => ({ id, style: { left: b.left, top: b.top, width: b.width, height: b.height } })));
      setBanner({ id, text: isFood ? `${name} sent ${label}` : `Host special: ${label} ${emoji}`, top: Math.max(8, box.top + 10) });
      clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => setBanner(null), BANNER_MS);
      playSound(isFood ? "special-chime" : "special-fanfare", now.volume);
      sparks.burst(isCalm ? 10 : isLarge ? 60 : 30, { layer: sparksRef.current, x: box.left + box.width / 2, y: box.top + box.height / 2, height: Math.min(box.height, box.width) });
      if (isShaking && !isCalm) {
        const moves = [0, -9, 9, -7, 7, -5, 5, -2, 0].map((x, i) => ({ transform: `translate(${x}px, ${i % 2 ? 3 : -3}px)` }));
        moves[0] = moves[8] = { transform: "translate(0, 0)" };
        target.animate(moves, { duration: 600 });
      }
    });
    return () => {
      stop();
      sparks.clear();
      clearTimeout(bannerTimer);
    };
  }, []);

  // A popover lies above a tile in full screen, if it opens after it.
  useEffect(() => {
    const layer = layerRef.current;
    if (!layer?.showPopover) return;
    const raise = () => {
      if (layer.matches(":popover-open")) layer.hidePopover();
      layer.showPopover();
    };
    raise();
    document.addEventListener("fullscreenchange", raise);
    return () => document.removeEventListener("fullscreenchange", raise);
  }, []);

  const drop = (setter, id) => setter((list) => list.filter((item) => item.id !== id));
  return (
    <div className={css.layer} ref={layerRef} popover="manual">
      {glows.map(({ id, style }) => <div key={id} className={css.glow} style={{ ...style, animationDuration: `${GLOW_MS}ms` }} aria-hidden="true" onAnimationEnd={() => drop(setGlows, id)} />)}
      <div ref={sparksRef} className={css.sparks} aria-hidden="true" />
      {floating.map(({ id, emoji, label, isFood, style }) => (
        <div key={id} className={`${css.floating} ${isFood ? css.plate : css.badge}`} style={{ ...style, animationDuration: `${isFood ? FOOD_MS : BADGE_MS}ms` }} aria-hidden="true" onAnimationEnd={() => drop(setFloating, id)}>
          <span>{emoji}</span>
          <small>{label}</small>
        </div>
      ))}
      <div role="status">{banner && <p key={banner.id} className={css.banner} style={{ top: banner.top, animationDuration: `${BANNER_MS}ms` }}>{banner.text}</p>}</div>
    </div>
  );
}
