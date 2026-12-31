import { useEffect, useRef, useState } from "react";

const LOUD = 0.012;
const CHECK_MS = 150;
const HOLD_MS = 900; // short pauses between words do not switch the highlight off

/** Ids of the tiles whose person is talking now. */
export function useSpeaking(tiles) {
  const [speaking, setSpeaking] = useState([]);
  const meters = useRef(new Map()); // tile id -> { track, source, analyser, heardAt }
  const context = useRef(null);

  useEffect(() => {
    try {
      context.current = new AudioContext();
    } catch {
      return; // no Web Audio: no highlight
    }
    const samples = new Float32Array(1024);
    const wake = () => context.current?.state === "suspended" && context.current.resume().catch(() => {});
    window.addEventListener("click", wake);
    window.addEventListener("keydown", wake);
    const timer = setInterval(() => {
      const now = performance.now();
      const ids = [];
      for (const [id, meter] of meters.current) {
        meter.analyser.getFloatTimeDomainData(samples);
        const power = samples.reduce((sum, v) => sum + v * v, 0) / samples.length;
        if (power > LOUD * LOUD) meter.heardAt = now;
        if (now - meter.heardAt < HOLD_MS) ids.push(id);
      }
      setSpeaking((old) => (old.join() === ids.join() ? old : ids));
    }, CHECK_MS);
    return () => {
      clearInterval(timer);
      window.removeEventListener("click", wake);
      window.removeEventListener("keydown", wake);
      context.current.close();
      context.current = null;
      meters.current.clear();
    };
  }, []);

  // Every render: follow people joining, leaving, muting and reconnecting.
  useEffect(() => {
    if (!context.current) return;
    const audible = tiles.filter((t) => !t.isScreen && t.audioTrack && t.micOn);
    for (const [id, { track, source }] of meters.current) {
      if (audible.some((t) => t.id === id && t.audioTrack === track)) continue;
      source.disconnect();
      meters.current.delete(id);
    }
    for (const { id, audioTrack: track } of audible) {
      if (meters.current.has(id)) continue;
      const source = context.current.createMediaStreamSource(new MediaStream([track]));
      const analyser = new AnalyserNode(context.current, { fftSize: 1024 });
      source.connect(analyser);
      meters.current.set(id, { track, source, analyser, heardAt: -Infinity });
    }
  });
  return speaking;
}
