const LOUD = 0.02; // quieter than this counts as silence
const HOLD_MS = 1500; // do not jump between people on every short sound

/** Finds who is speaking, for the "Active speaker" layout. */
export function createSpeakerMeter() {
  const context = new AudioContext();
  const meters = new Map(); // tile id -> { track, source, analyser }
  const samples = new Float32Array(1024);
  let current = "";
  let changedAt = 0;

  function loudness({ analyser }) {
    analyser.getFloatTimeDomainData(samples);
    return Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);
  }

  function update() {
    let best = { id: "", level: LOUD };
    for (const [id, meter] of meters) {
      const level = loudness(meter);
      if (level > best.level) best = { id, level };
    }
    if (!best.id || best.id === current || performance.now() - changedAt < HOLD_MS) return;
    current = best.id;
    changedAt = performance.now();
  }
  const timer = setInterval(update, 200);

  return {
    /** The last person who spoke; empty until someone does. */
    speakerId: () => current,
    sync(tiles) {
      for (const [id, meter] of meters) {
        if (tiles.some((t) => t.id === id && t.audioTrack === meter.track)) continue;
        meter.source.disconnect();
        meters.delete(id);
        if (id === current) current = "";
      }
      for (const { id, audioTrack: track } of tiles) {
        if (!track || meters.has(id)) continue;
        const source = context.createMediaStreamSource(new MediaStream([track]));
        const analyser = new AnalyserNode(context, { fftSize: 1024 });
        source.connect(analyser);
        meters.set(id, { track, source, analyser });
      }
    },
    close() {
      clearInterval(timer);
      context.close();
    },
  };
}
