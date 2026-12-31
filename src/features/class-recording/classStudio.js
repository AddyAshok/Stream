import { AUDIO_BITS, CAMERA_REQUESTS, FPS, LEVELS, MIC_REQUEST, MOTION_FPS, SCREEN_REQUEST, VIDEO_BITS, recordingType } from "./config.js";
import { inspect } from "./saveClass.js";
import { createSoundMix } from "./soundMix.js";
import { createStage } from "./stage.js";

const quality = (track) => {
  const { width, height, frameRate } = track?.getSettings() || {};
  return width ? `${width}x${height}, ${Math.round(frameRate)} fps` : "";
};

/**
 * Everything behind the class recording: its own streams, one 1920x1080 canvas (screen plus camera)
 * and its own recorder. Nothing is shared with the interview room.
 * onChange(patch): { screen, camera, mic: quality text or "", hasScreenSound, isBasicNoise }.
 * onProblem("slow" | "camera" | "mic"): while recording: too few pictures, camera stuck, nothing heard.
 * onLost("camera" | "mic"): unplugged. onShareEnd: the browser's own "Stop sharing".
 */
export function createClassStudio({ overlay, onChange, onLost, onProblem, onShareEnd }) {
  const lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let look = overlay;
  const withMotion = () => ({ ...look, isStill: lessMotion.matches });
  const stage = createStage(withMotion(), { onSecond: watch, onStall: () => onProblem("camera") });
  const updateLook = () => stage.setLook(withMotion());
  lessMotion.addEventListener("change", updateLook);
  const sound = createSoundMix();
  const live = { screen: null, camera: null, mic: null }; // tracks
  let screenSound = null;
  let level = LEVELS[1];
  let slowSeconds = 0;
  let silentSeconds = 0;
  let isClosed = false;
  let recorder = null;

  /** Once a second. */
  function watch(drawn) {
    slowSeconds = recorder && drawn < level.fps * 0.6 ? slowSeconds + 1 : 0;
    if (slowSeconds === 5) onProblem("slow");
    // Even a quiet room is never exactly silent, so this means a muted or broken mic.
    silentSeconds = live.mic && sound.level() < 0.00001 ? silentSeconds + 1 : 0;
    if (silentSeconds === 5) onProblem("mic");
  }

  function setLevel(next) {
    level = next;
    stage.setLevel(level);
  }

  // ---- Devices ----

  function release(kind) {
    const old = live[kind];
    live[kind] = null;
    if (kind === "mic") sound.removeMic();
    else stage.setSource(kind, null);
    old?.stop();
    if (kind === "screen") {
      sound.setScreen(null);
      screenSound?.stop();
      screenSound = null;
    }
    if (!isClosed) onChange({ [kind]: "" });
  }

  /** Takes over a new track, or drops it when the page was left meanwhile. */
  function use(kind, stream, onEnd) {
    const [track] = kind === "mic" ? stream.getAudioTracks() : stream.getVideoTracks();
    if (isClosed) {
      stream.getTracks().forEach((one) => one.stop());
      return null;
    }
    release(kind);
    live[kind] = track;
    if (kind !== "mic") stage.setSource(kind, track);
    track.addEventListener("ended", () => {
      if (live[kind] !== track) return;
      release(kind);
      onEnd();
    });
    return track;
  }

  async function openCamera() {
    let error;
    for (const video of CAMERA_REQUESTS) {
      try {
        return await navigator.mediaDevices.getUserMedia({ video });
      } catch (err) {
        error = err;
        if (!["OverconstrainedError", "NotReadableError", "AbortError"].includes(err.name)) break;
      }
    }
    throw error;
  }

  // ---- Recorder ----

  /** Picture and sound in one stream: the sound track is always in it. */
  function createRecorder(format) {
    const video = stage.startOutput();
    video.contentHint = level.fps === FPS ? "detail" : "motion"; // text stays sharp
    const stream = new MediaStream([video, sound.track]);
    return new MediaRecorder(stream, { mimeType: recordingType(format), videoBitsPerSecond: VIDEO_BITS, audioBitsPerSecond: AUDIO_BITS });
  }
  function tryOut(format) {
    return new Promise((resolve) => {
      const test = createRecorder(format);
      const chunks = [];
      test.ondataavailable = ({ data }) => chunks.push(data);
      test.onstop = () => {
        test.stream.getVideoTracks()[0].stop();
        resolve(new Blob(chunks));
      };
      test.start();
      setTimeout(() => test.state !== "inactive" && test.stop(), 2600);
    });
  }

  return {
    view: stage.view,
    setOverlay(next) {
      look = next;
      updateLook();
    },
    canHide: stage.canHide,
    isSharing: () => Boolean(live.screen),
    level: () => (live.mic ? sound.level() : 0),

    /** Call from a click. */
    async share(isMotion) {
      sound.wake();
      const stream = await navigator.mediaDevices.getDisplayMedia(SCREEN_REQUEST(isMotion ? MOTION_FPS : FPS));
      const track = use("screen", stream, onShareEnd);
      if (!track) return;
      [screenSound = null] = stream.getAudioTracks();
      sound.setScreen(screenSound);
      this.setMotion(isMotion);
      onChange({ screen: quality(track), hasScreenSound: Boolean(screenSound) });
    },
    stopShare: () => release("screen"),
    /** 60 fps for moving content; otherwise the picture is kept as sharp as possible. */
    setMotion(isOn) {
      setLevel(LEVELS[isOn ? 0 : 1]);
      const track = live.screen;
      if (!track) return;
      track.contentHint = isOn ? "motion" : "detail";
      track.applyConstraints(SCREEN_REQUEST(level.fps).video).then(() => live.screen === track && onChange({ screen: quality(track) }), () => {});
    },

    async startCamera() {
      const track = use("camera", await openCamera(), () => onLost("camera"));
      if (track) onChange({ camera: quality(track) });
    },
    stopCamera: () => release("camera"),
    async startMic(isClean) {
      sound.wake();
      const track = use("mic", await navigator.mediaDevices.getUserMedia({ audio: MIC_REQUEST(isClean) }), () => onLost("mic"));
      if (!track) return;
      const isStrong = await sound.setMic(track, isClean);
      if (live.mic === track) onChange({ mic: "on", isBasicNoise: isClean && !isStrong });
    },
    stopMic: () => release("mic"),

    /**
     * Records about two seconds for nothing and counts the pictures. While there are too few, it
     * goes to a lighter level. Returns { height, fps, isReduced }.
     */
    async prepare(format) {
      await sound.wake();
      const first = level;
      for (const next of LEVELS.slice(LEVELS.indexOf(first))) {
        if (next !== first) {
          setLevel(next);
          await new Promise((resolve) => setTimeout(resolve, 600)); // pictures in the old size are still on their way, and a file keeps the size of its first one
        }
        if (next === LEVELS.at(-1) || !live.screen) break;
        const { fps } = await inspect(await tryOut(format), 1);
        if (fps >= next.fps * 0.8) break;
        console.warn(`Class recording: ${fps.toFixed(0)} of ${next.fps} pictures a second at ${next.height}p, using less.`);
      }
      return { ...level, isReduced: level !== first };
    },

    /** onChunk(blob): every second. onDone({ blob, error }): once, whatever ends the recording. */
    record(format, onChunk, onDone) {
      const chunks = [];
      let error = null;
      const next = createRecorder(format);
      next.ondataavailable = ({ data }) => {
        if (!data.size) return;
        chunks.push(data);
        onChunk(data);
      };
      next.onerror = (e) => (error = e.error || new Error("unknown error"));
      next.onstop = () => {
        recorder = null;
        next.stream.getVideoTracks()[0].stop();
        onDone({ blob: new Blob(chunks, { type: `video/${format}` }), error });
      };
      next.start(1000); // a piece every second, so an error does not lose everything
      recorder = next;
    },
    stop: () => recorder?.state !== "inactive" && recorder?.stop(),

    close() {
      if (isClosed) return;
      isClosed = true;
      if (recorder) recorder.onstop = null;
      if (recorder && recorder.state !== "inactive") recorder.stop();
      ["screen", "camera", "mic"].forEach(release);
      lessMotion.removeEventListener("change", updateLook);
      stage.close();
      sound.close();
    },
  };
}
