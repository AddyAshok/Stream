import { useCallback, useEffect, useRef, useState } from "react";
import { createAudioMixer } from "../lib/audioMix.js";
import { createFormatRecorder, recordingType } from "../lib/formatRecorder.js";
import { pickRecordingScale } from "../lib/pickRecordingSize.js";

const SLOW_FPS = 20;
const SLOW_SECONDS = 5;

/**
 * Records 16:9, 9:16 or both, with one shared audio mix.
 * draw(ctx, format) paints a frame. onChange gets "16:9", "9:16", "both" or "" (nothing).
 */
export function useRecorder({ draw, quality, reelLimit, audioTracks, isLive, onChange, onSlow, onError }) {
  const [startTimes, setStartTimes] = useState({}); // format -> when it started
  const [starting, setStarting] = useState(false);
  const [now, setNow] = useState(0);
  const recorders = useRef(new Map()); // format -> recorder
  const audio = useRef(null); // { context, mixer }
  const latest = useRef({});
  latest.current = { draw, audioTracks, isLive, onChange, onSlow };

  const formats = Object.keys(startTimes);
  const recording = formats.length > 0;

  // People joining, leaving or being muted change the mix.
  useEffect(() => audio.current?.mixer.sync(latest.current.audioTracks));

  function publish() {
    const active = [...recorders.current.keys()];
    latest.current.onChange(active.length === 2 ? "both" : active[0] || "");
  }

  function onStopped(format) {
    recorders.current.delete(format);
    setStartTimes(({ [format]: _, ...rest }) => rest);
    if (!recorders.current.size) {
      audio.current?.context.close();
      audio.current = null;
    }
    publish();
  }

  /** Formats passed together start at the same moment. */
  async function start(wanted) {
    const fresh = wanted.filter((format) => !recorders.current.has(format));
    if (!fresh.length || starting) return;
    if (!recordingType()) return onError("This browser does not support recording. Use Chrome or Edge.");
    setStarting(true);
    const created = [];
    try {
      const scale = await pickRecordingScale(quality);
      if (!latest.current.isLive) return; // the meeting ended during the speed test
      if (!audio.current) {
        const context = new AudioContext();
        audio.current = { context, mixer: createAudioMixer(context) };
        audio.current.mixer.sync(latest.current.audioTracks);
      }
      for (const format of fresh) {
        const recorder = createFormatRecorder({
          format,
          scale,
          draw: (ctx) => latest.current.draw(ctx, format),
          audioTrack: audio.current.mixer.track,
          onStop: () => onStopped(format),
          onError,
        });
        created.push([format, recorder]);
      }
      const at = Date.now();
      created.forEach(([, recorder]) => recorder.start(at));
      created.forEach(([format, recorder]) => recorders.current.set(format, recorder));
      setNow(at);
      setStartTimes((old) => ({ ...old, ...Object.fromEntries(fresh.map((format) => [format, at])) }));
      publish();
    } catch (err) {
      created.forEach(([, recorder]) => recorder.stop());
      onError(`Recording did not start: ${err.message}`);
    } finally {
      setStarting(false);
    }
  }

  const stop = useCallback((format) => recorders.current.get(format)?.stop(), []);
  const stopAll = useCallback(() => [...recorders.current.values()].forEach((r) => r.stop()), []);

  // Timers on the buttons, and the reel time limit.
  useEffect(() => {
    if (!recording) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [recording]);
  const seconds = (format) => Math.max(0, Math.floor((now - startTimes[format]) / 1000));
  const reelDone = Boolean(startTimes["9:16"]) && seconds("9:16") >= reelLimit;
  useEffect(() => {
    if (reelDone) stop("9:16");
  }, [reelDone, stop]);

  // Warn once per recording when drawing stays under 20 fps for 5 seconds.
  useEffect(() => {
    if (!recording) return;
    let slowFor = 0;
    let before = new Map();
    let checkedAt = performance.now();
    const id = setInterval(() => {
      const elapsed = (performance.now() - checkedAt) / 1000;
      checkedAt = performance.now();
      const counts = new Map([...recorders.current].map(([format, r]) => [format, r.frameCount()]));
      const isSlow = [...counts].some(([f, n]) => before.has(f) && (n - before.get(f)) / elapsed < SLOW_FPS);
      before = counts;
      slowFor = isSlow ? slowFor + elapsed : 0;
      if (slowFor < SLOW_SECONDS) return;
      latest.current.onSlow();
      clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [recording, formats.length]);

  return { recording, starting, isRecording: (format) => format in startTimes, seconds, start, stop, stopAll };
}
