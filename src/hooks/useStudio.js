import { useEffect, useRef, useState } from "react";
import { drawLayout } from "../lib/drawLayout.js";
import { createSpeakerMeter } from "../lib/speakerMeter.js";
import { createWideStage, prepareWideStage } from "../lib/wideStage.js";
import { createVideoPool } from "../lib/videoPool.js";

/** The 16:9 recording and its preview look like the room. */
const ROOM_LOOK = { background: { color: "#0d1417" }, transparency: 0, phoneFit: "own", badges: true, frameSize: 100 };

const DEFAULTS = {
  layout: "equal", // or "speaker"
  background: { color: "", image: null },
  transparency: 0,
  phoneFit: "blur",
  badges: true,
  frameSize: 100, // percent
};

/**
 * The look of the reel: settings plus draw(), which the previews and the reel recording share.
 * largeId: the person made larger in the reel. spotlightId: the spotlight on my screen.
 * hasFilters: people's filters are in the recordings too (features/filters).
 * badge: the channel badge, or null.
 * recorded: which tiles are in the recording and how large, from features/layout/useLayout.js. The
 * others keep their video open, so they can come back without a gap.
 * chat: messages to draw into the 16:9 recording, or null.
 * isReady: keep every video open, so a recording has everyone's picture from its first frame.
 * isActive: a preview or a recording is running.
 */
export function useStudio({ hasFilters, recorded, chat, badge, people, screenTiles, largeId, spotlightId, isReady, isActive }) {
  const [settings, setSettings] = useState(DEFAULTS);
  const pool = useRef(null);
  pool.current ??= createVideoPool();
  const meter = useRef(null);
  const latest = useRef({});
  latest.current = { hasFilters, recorded, chat, badge, people, screenTiles, largeId, spotlightId, settings };

  const needsMeter = isActive && settings.layout === "speaker";
  useEffect(() => {
    if (!needsMeter) return;
    meter.current = createSpeakerMeter();
    return () => {
      meter.current.close();
      meter.current = null;
    };
  }, [needsMeter]);

  useEffect(() => {
    if (isReady) prepareWideStage();
  }, [isReady]);

  // Every render: the 16:9 recording follows every change of the room and the layout.
  const wide = useRef(null);
  const wideScene = () => {
    const now = latest.current;
    return {
      people: now.people,
      screens: now.screenTiles,
      shown: now.recorded.tiles.map((t) => t.id),
      options: { ...ROOM_LOOK, largeId: now.spotlightId, sharesById: now.recorded.sharesById, isFull: now.recorded.isFull, frame: now.recorded.frame, filters: now.hasFilters },
      badge: now.badge,
      chat: now.chat,
    };
  };
  useEffect(() => wide.current?.update(wideScene()));

  // Every render: follow people joining and leaving.
  useEffect(() => {
    meter.current?.sync(people.filter((p) => !p.hostMuted && recorded.tiles.includes(p)));
    const shown = isReady || isActive ? [...people, ...screenTiles].filter((t) => t.stream) : [];
    pool.current.keep(shown.map((t) => t.id));
    shown.forEach((t) => pool.current.videoFor(t));
  });

  /** extra: placeholder tiles that only the preview shows. */
  const draw = useRef((ctx, format, extra = []) => {
    const now = latest.current;
    const { tiles, sharesById, isFull, frame } = now.recorded;
    const isRoom = format === "16:9";
    const { layout, ...look } = now.settings;
    const speaker = layout === "speaker" ? meter.current?.speakerId() || now.people.find((p) => tiles.includes(p))?.id : "";
    drawLayout(ctx, format, [...now.people.filter((p) => tiles.includes(p)), ...extra], {
      ...(isRoom ? ROOM_LOOK : look),
      filters: now.hasFilters,
      badge: now.badge,
      screens: now.screenTiles.filter((s) => tiles.includes(s)),
      sharesById,
      isFull,
      frame: isRoom ? frame : null,
      largeId: isRoom ? now.spotlightId : now.largeId || speaker,
      videoFor: pool.current.videoFor,
    });
  }).current;

  /** The picture of the 16:9 recording: { videoTrack, frameCount, stop }, or null where the browser cannot do it in the background. */
  const openWide = useRef(async () => {
    const stage = createWideStage(wideScene());
    if (!stage) return null;
    wide.current = stage;
    const picture = await stage.ready;
    const stop = () => {
      if (wide.current === stage) wide.current = null;
      stage.stop();
    };
    return { ...stage, ...picture, stop };
  }).current;

  const change = (patch) => setSettings((old) => ({ ...old, ...patch }));
  return { settings, change, draw, openWide };
}
