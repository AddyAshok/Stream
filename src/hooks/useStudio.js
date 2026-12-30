import { useEffect, useRef, useState } from "react";
import { drawLayout } from "../lib/drawLayout.js";
import { createSpeakerMeter } from "../lib/speakerMeter.js";
import { createVideoPool } from "../lib/videoPool.js";

const DEFAULTS = {
  layout: "equal", // or "speaker"
  background: { color: "", image: null },
  transparency: 0,
  phoneFit: "own", // each phone user's choice, which is "blur" unless they change it
  badges: true,
};

/**
 * The look of the recordings: settings plus draw(), which the previews and the recorder share.
 * isReady: keep every video open, so a recording has everyone's picture from its first frame.
 * isActive: a preview or a recording is running.
 */
export function useStudio({ people, screenTile, largeId, isReady, isActive }) {
  const [settings, setSettings] = useState(DEFAULTS);
  const pool = useRef(null);
  pool.current ??= createVideoPool();
  const meter = useRef(null);
  const latest = useRef({});
  latest.current = { people, screenTile, largeId, settings };

  const needsMeter = isActive && settings.layout === "speaker";
  useEffect(() => {
    if (!needsMeter) return;
    meter.current = createSpeakerMeter();
    return () => {
      meter.current.close();
      meter.current = null;
    };
  }, [needsMeter]);

  // Every render: follow people joining and leaving.
  useEffect(() => {
    meter.current?.sync(people.filter((p) => !p.hostMuted));
    const shown = isReady || isActive ? [...people, screenTile].filter((t) => t?.stream) : [];
    pool.current.keep(shown.map((t) => t.id));
    shown.forEach((t) => pool.current.videoFor(t));
  });

  /** extra: placeholder tiles that only the preview shows. */
  const draw = useRef((ctx, format, extra = []) => {
    const now = latest.current;
    const { layout, ...look } = now.settings;
    const speaker = layout === "speaker" ? meter.current?.speakerId() || now.people[0]?.id : "";
    drawLayout(ctx, format, [...now.people, ...extra], {
      ...look,
      screen: now.screenTile,
      largeId: now.largeId || speaker,
      videoFor: pool.current.videoFor,
    });
  }).current;

  const change = (patch) => setSettings((old) => ({ ...old, ...patch }));
  return { settings, change, draw };
}
