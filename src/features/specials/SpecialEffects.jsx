import { useEffect, useRef, useState } from "react";
import { isPhoneLayout } from "../mobile/useScreen.js";
import { Effect } from "./effects.jsx";
import { playSpecialSound } from "./sounds.js";
import { createSparks } from "./sparks.js";
import { onSpecial } from "./specials.js";
import css from "./specials.module.css";

const SHOWN_MS = { food: 3200, badge: 3800, storm: 3500, rain: 3000, dance: 3200, emotion: 3000 };
const BANNER_MS = 2200;
const GLOW_MS = 1000;
const SHAKE_MS = 600;
const LIGHTNING_MS = [300, 1400]; // as in effects.jsx
const MAX_EFFECTS = 12;

const isOnScreen = (box) => box.width > 0 && box.bottom > 60 && box.top < window.innerHeight - 60;

/** The stage as I see it now: its box, what can shake, and the host's tile in it. */
function lookAtStage(hostId) {
  const stage = document.querySelector(".stage");
  const full = document.fullscreenElement?.closest(".tile") || document.querySelector(".tile.covering");
  const target = full || stage;
  const area = target.getBoundingClientRect();
  const box = isOnScreen(area) ? area : new DOMRect(0, 0, window.innerWidth, window.innerHeight * 0.8); // a phone scrolled down to the chat
  const hostTile = (full ? [full] : [...stage.querySelectorAll(".tile")]).find((tile) => tile.dataset.id === hostId);
  return { target, box, hostBox: hostTile?.getBoundingClientRect() };
}

function shake(target) {
  const steps = [0, -9, 9, -7, 7, -5, 5, -2, 0];
  target.animate(steps.map((x, i) => ({ transform: `translate(${x}px, ${x ? (i % 2 ? 3 : -3) : 0}px)` })), { duration: SHAKE_MS });
}

/**
 * Shows the host's specials to everyone, each one once over the stage. The layer lies over the stage, not
 * in it, so recordings do not have it. Place it in .room-body, not in .room: useStageHeight.js counts
 * the children of .room as bars.
 * hostId: the host's tile. volume: 0 to 1, 0 when my sound is off. isPaused: the older 16:9 recording films this tab.
 */
export default function SpecialEffects({ hostId, volume, isPaused }) {
  const [effects, setEffects] = useState([]);
  const [glow, setGlow] = useState(null);
  const [banner, setBanner] = useState(null);
  const layerRef = useRef(null);
  const sparksRef = useRef(null);
  const latest = useRef({});
  latest.current = { hostId, volume, isPaused };

  useEffect(() => {
    const sparks = createSparks();
    const timers = new Set();
    const after = (ms, action) => {
      const timer = setTimeout(() => {
        timers.delete(timer);
        action();
      }, ms);
      timers.add(timer);
    };
    let count = 0;
    const stop = onSpecial((special) => {
      const now = latest.current;
      if (now.isPaused || !sparksRef.current) return;
      const { kind, emoji, label, name } = special;
      const isCalm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const isLight = isPhoneLayout();
      const { target, box, hostBox } = lookAtStage(now.hostId);
      const id = count++;
      const isSame = (item) => item?.id === id;
      const isWeather = kind === "storm" || kind === "rain";

      // New weather takes the place of the old one: two storms at once are only gray.
      setEffects((list) => [...list.filter((e) => !(isWeather && e.isWeather)), { id, special, box, isCalm, isLight, isWeather }].slice(-MAX_EFFECTS));
      after(SHOWN_MS[kind], () => setEffects((list) => list.filter((e) => !isSame(e))));
      if (hostBox) {
        setGlow({ id, style: { left: hostBox.left, top: hostBox.top, width: hostBox.width, height: hostBox.height } });
        after(GLOW_MS, () => setGlow((old) => (isSame(old) ? null : old)));
      }
      setBanner({ id, text: kind === "food" ? `${name} sent ${label}` : `Host special: ${label} ${emoji}`, top: Math.max(8, box.top + 10) });
      after(BANNER_MS, () => setBanner((old) => (isSame(old) ? null : old)));

      playSpecialSound(special.id, now.volume);
      if (kind === "food" || kind === "badge") {
        sparks.burst(isCalm ? 10 : isLight ? 15 : special.isLarge ? 60 : 30, { layer: sparksRef.current, x: box.left + box.width / 2, y: box.top + box.height / 2, height: Math.min(box.height, box.width) });
      }
      if (isCalm) return;
      if (special.isShaking) shake(target);
      if (kind === "storm") LIGHTNING_MS.forEach((ms) => after(ms, () => target.isConnected && shake(target)));
    });
    return () => {
      stop();
      sparks.clear();
      timers.forEach(clearTimeout);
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

  return (
    <div className={css.layer} ref={layerRef} popover="manual">
      {glow && <div key={glow.id} className={css.glow} style={glow.style} aria-hidden="true" />}
      <div ref={sparksRef} className={css.sparks} aria-hidden="true" />
      <div aria-hidden="true">{effects.map(({ id, ...effect }) => <Effect key={id} {...effect} />)}</div>
      <div role="status">{banner && <p key={banner.id} className={css.banner} style={{ top: banner.top }}>{banner.text}</p>}</div>
    </div>
  );
}
