import { useCallback, useEffect, useRef, useState } from "react";
import { RECORD_THIS_TAB } from "../config.js";
import { createAudioMixer } from "../lib/audioMix.js";
import { canCaptureScreen, deviceType } from "../lib/device.js";
import { createFormatRecorder, recordingType } from "../lib/formatRecorder.js";
import { createMeetingCanvas } from "../lib/meetingCanvas.js";
import { pickRecordingScale } from "../lib/pickRecordingSize.js";
import { captureRoom, WrongTabError } from "../lib/tabCapture.js";
import { createWideRecorder } from "../lib/wideRecorder.js";
import { STR } from "../strings.js";

const SLOW_FPS = 20;
const SLOW_SECONDS = 5;

const UNSUPPORTED = STR.useRecorder.thisDeviceDoesNotSupport;
const PICK_THIS_TAB = STR.common.selectThisTabAndKeep;
const canRecordTab = () => canCaptureScreen() && deviceType() !== "mobile";

/** An audio mix with its own AudioContext. */
function openMix(tracks) {
  const context = new AudioContext();
  const mixer = createAudioMixer(context);
  mixer.sync(tracks);
  return { track: mixer.track, sync: mixer.sync, close: () => context.close() };
}

/**
 * Records 16:9, 9:16 or both, each from its own picture.
 * openWide: gives the 16:9 picture. draw() is used where it gives none.
 * getStage: the element with the videos. draw(ctx, format) paints a reel frame.
 * audioTracks: everyone's sound. ownTracks: only mine, which the tab itself does not play.
 * hasOwnVolumes: the host turned someone down for themselves, so the tab's sound is not complete.
 * onChange gets "16:9", "9:16", "both" or "" (nothing).
 */
export function useRecorder({ openWide, getStage, draw, quality, reelLimit, audioTracks, ownTracks, hasOwnVolumes, isLive, onChange, onSlow, onError }) {
  const [startTimes, setStartTimes] = useState({}); // format -> when it started
  const [starting, setStarting] = useState(""); // the first format that is being opened
  const [capture, setCapture] = useState(null); // 16:9: { phase: "picking" | "on", isClean }
  const [now, setNow] = useState(0);
  const recorders = useRef(new Map()); // format -> recorder
  const mixes = useRef(new Map()); // format -> { track, sync, close, tracks() }
  const latest = useRef({});
  latest.current = { draw, audioTracks, ownTracks, hasOwnVolumes, isLive, onChange, onSlow };

  const formats = Object.keys(startTimes);
  const recording = formats.length > 0;

  // People joining, leaving or being muted change the mix.
  useEffect(() => mixes.current.forEach((mix) => mix.sync(mix.tracks())));

  function publish() {
    const active = [...recorders.current.keys()];
    latest.current.onChange(active.length === 2 ? "both" : active[0] || "");
  }

  function closeMix(format) {
    mixes.current.get(format)?.close();
    mixes.current.delete(format);
  }

  function onStopped(format) {
    recorders.current.delete(format);
    closeMix(format);
    if (format === "16:9") setCapture(null);
    setStartTimes(({ [format]: _, ...rest }) => rest);
    publish();
  }

  /** The tab's sound has everyone but me. Without it, or when the host turned someone down, mix all voices directly. */
  async function openTab() {
    const tab = await captureRoom(getStage());
    const tracks = () => (tab.audioTrack && !latest.current.hasOwnVolumes ? [tab.audioTrack, ...latest.current.ownTracks] : latest.current.audioTracks);
    tab.videoTrack.addEventListener("ended", () => stop("16:9")); // the browser's own "Stop sharing"
    return { source: tab, tracks };
  }

  /** 16:9 at full size, drawn from everyone's own video. */
  async function openWidePicture() {
    const source = (await openWide()) || createMeetingCanvas("16:9", 1, (ctx) => latest.current.draw(ctx, "16:9"));
    return { source, tracks: () => latest.current.audioTracks };
  }

  async function openReel() {
    const scale = await pickRecordingScale(quality);
    const source = createMeetingCanvas("9:16", scale, (ctx) => latest.current.draw(ctx, "9:16"));
    return { source, tracks: () => latest.current.audioTracks };
  }

  /** Call from a click. Formats passed together start at the same moment. */
  async function start(wanted) {
    const fresh = wanted.filter((format) => !recorders.current.has(format));
    if (!fresh.length || starting) return;
    if (!recordingType()) return onError(STR.useRecorder.thisBrowserDoesNotSupport);
    const hasTab = RECORD_THIS_TAB && fresh.includes("16:9");
    if (fresh.includes("16:9") && !canRecordTab()) return onError(UNSUPPORTED);
    setStarting(fresh[0]);
    if (hasTab) setCapture({ phase: "picking" }); // hides the UI before anything is captured
    const opened = [];
    try {
      // The tab comes first: the browser only allows it right after the click.
      if (hasTab) opened.push(["16:9", await openTab()]);
      else if (fresh.includes("16:9")) opened.push(["16:9", await openWidePicture()]);
      if (fresh.includes("9:16")) opened.push(["9:16", await openReel()]);
      if (!latest.current.isLive) throw new Error(STR.useRecorder.theMeetingHasEnded);
      const created = opened.map(([format, { source, tracks }]) => {
        const mix = { ...openMix(tracks()), tracks };
        mixes.current.set(format, mix);
        const options = { format, source, audioTrack: mix.track, onStop: () => onStopped(format), onError };
        return [format, source.isEncoded ? createWideRecorder(options) : createFormatRecorder(options)];
      });
      const at = Date.now();
      for (const [format, recorder] of created) {
        recorder.start(at);
        recorders.current.set(format, recorder);
      }
      if (hasTab) setCapture({ phase: "on", isClean: opened[0][1].source.isClean });
      setNow(at);
      setStartTimes((old) => ({ ...old, ...Object.fromEntries(fresh.map((format) => [format, at])) }));
      publish();
    } catch (err) {
      fresh.forEach((format) => {
        recorders.current.delete(format);
        closeMix(format);
      });
      opened.forEach(([, { source }]) => source.stop());
      if (hasTab) setCapture(null);
      if (err instanceof WrongTabError) onError(PICK_THIS_TAB);
      // NotAllowedError: the host closed the browser's dialog.
      else if (err.name !== "NotAllowedError") onError(STR.useRecorder.recordingDidNotStart(err.message));
    } finally {
      setStarting("");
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

  // Warn once per reel recording when drawing stays under 20 fps for 5 seconds.
  useEffect(() => {
    if (!recording) return;
    let slowFor = 0;
    let before = new Map();
    let checkedAt = performance.now();
    const id = setInterval(() => {
      const elapsed = (performance.now() - checkedAt) / 1000;
      checkedAt = performance.now();
      const counts = new Map([...recorders.current].filter(([, r]) => r.frameCount).map(([format, r]) => [format, r.frameCount()]));
      const isSlow = [...counts].some(([f, n]) => before.has(f) && (n - before.get(f)) / elapsed < SLOW_FPS);
      before = counts;
      slowFor = isSlow ? slowFor + elapsed : 0;
      if (slowFor < SLOW_SECONDS) return;
      latest.current.onSlow();
      clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [recording, formats.length]);

  return { recording, starting, capture, isRecording: (format) => format in startTimes, seconds, start, stop, stopAll };
}
