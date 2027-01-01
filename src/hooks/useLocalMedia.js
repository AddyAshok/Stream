import { useEffect, useMemo, useRef, useState } from "react";
import { MEDIA_CONSTRAINTS } from "../config.js";
import { facingOf, openOtherCamera, useHasCameras } from "../features/camera/flip.js";
import { createBlankTracks } from "../lib/blankTracks.js";
import { isHandheld } from "../lib/device.js";
import { logJoin } from "../lib/joinLog.js";
import { createMicProcessor } from "../lib/micProcessor.js";
import { STR } from "../strings.js";

const MIC_TEXT = {
  blocked: STR.useLocalMedia.micBlockedYouCanListen,
  missing: STR.useLocalMedia.noMicFoundYouCan,
  busy: STR.useLocalMedia.anotherAppIsUsingThe,
  unsupported: STR.useLocalMedia.thisBrowserCannotUseThe,
  insecure: STR.useLocalMedia.theMicNeedsASecure,
  waiting: STR.useLocalMedia.theMicIsWaiting,
  stopped: STR.useLocalMedia.theMicStopped,
};
const NO_ANSWER_MS = 6000; // phones: some in-app browsers never answer the question
const PAUSED_CHECK_MS = 700;
const CAMERA_TEXT = {
  blocked: STR.useLocalMedia.cameraIsBlocked,
  missing: STR.useLocalMedia.noCameraFound,
  busy: STR.useLocalMedia.anotherAppIsUsingThe2,
  unsupported: STR.useLocalMedia.thisBrowserCannotUseThe2,
  insecure: STR.useLocalMedia.theCameraNeedsALink,
};

/** Phones may refuse the detailed request, so they get a second, simple one. */
async function openDevice(constraints) {
  try {
    return await navigator.mediaDevices.getUserMedia(constraints);
  } catch (err) {
    const isRefused = ["NotAllowedError", "SecurityError", "NotFoundError"].includes(err.name);
    if (isRefused || !constraints.audio || !isHandheld()) throw err;
    return navigator.mediaDevices.getUserMedia({ audio: true });
  }
}

function problemOf(err) {
  if (!window.isSecureContext) return "insecure";
  if (!navigator.mediaDevices?.getUserMedia) return "unsupported";
  if (["NotAllowedError", "SecurityError"].includes(err.name)) return "blocked";
  if (["NotFoundError", "OverconstrainedError"].includes(err.name)) return "missing";
  return "busy";
}

/** Plain message for the current problems, or "". */
export function mediaMessage({ mic, cam }, isJoined) {
  if (mic && cam) return `${CAMERA_TEXT[cam]} ${MIC_TEXT[mic]}`;
  if (mic) return MIC_TEXT[mic];
  if (!cam) return "";
  return `${CAMERA_TEXT[cam]} ${isJoined ? STR.useLocalMedia.youCanContinueWithMic : STR.useLocalMedia.joiningWithMicOnly}`;
}

/**
 * My mic and camera. Nothing is requested until toggleMic(), toggleCam() or a participant's start(), and a refusal
 * never stops the meeting: silence and a black picture are sent instead.
 * Everyone starts with both off, the interviewer too.
 */
export function useLocalMedia() {
  const [tracks, setTracks] = useState({ mic: null, cam: null });
  const [cleanMic, setCleanMic] = useState(null); // the mic after voice clean-up
  const [blank, setBlank] = useState(null); // set once we are ready to join
  const [problems, setProblems] = useState({}); // { mic, cam } -> why it is not available
  const [micWanted, setMicWanted] = useState(false);
  const [camWanted, setCamWanted] = useState(false);
  const [hostMuted, setHostMuted] = useState(false);
  const [isMicPaused, setIsMicPaused] = useState(false); // by the phone, for example during a phone call
  const [isAskingMic, setIsAskingMic] = useState(false);
  const [isFlipping, setIsFlipping] = useState(false); // changing to the other camera
  const [flipProblem, setFlipProblem] = useState("");
  const session = useRef({ run: 0, pending: {}, tracks: [], blank: null });

  const { mic, cam } = tracks;
  const hasCameras = useHasCameras(cam);
  const micOn = Boolean(mic) && micWanted && !hostMuted;
  const camOn = Boolean(cam) && camWanted;
  const stream = useMemo(() => (blank ? new MediaStream([mic, cam].filter(Boolean)) : null), [blank, mic, cam]);
  const audioTrack = blank && (cleanMic || mic || blank.audio);
  const videoTrack = blank && (cam || blank.video);

  function watchEnd(kind, track) {
    track.addEventListener("ended", () => {
      logJoin("permission", `${kind} stopped by the device or browser`);
      setTracks((old) => (old[kind] === track ? { ...old, [kind]: null } : old));
      if (kind === "mic" && isHandheld() && session.current.micWanted) setProblems((old) => ({ ...old, mic: "stopped" }));
    });
  }

  /** The other camera. Only the video track changes; the mic and the connections stay as they are. */
  async function flipCam() {
    const { current } = session;
    if (!cam || current.isFlipping) return;
    current.isFlipping = true;
    setIsFlipping(true);
    setFlipProblem("");
    const { track, err } = await openOtherCamera(cam);
    current.isFlipping = false;
    if (current.run !== session.current.run) return track?.stop(); // left meanwhile
    setIsFlipping(false);
    if (track !== cam) {
      current.tracks = [...current.tracks.filter((t) => t !== cam), track].filter(Boolean);
      if (track) {
        track.enabled = cam.enabled;
        watchEnd("cam", track);
      }
      setTracks((old) => ({ ...old, cam: track }));
    }
    if (!err) return;
    logJoin("permission", `flip camera: ${err.name}: ${err.message}`);
    setFlipProblem(track ? "Could not switch the camera. Your previous camera is still on." : "Could not switch the camera. Turn your camera on again.");
  }

  /** kind: "mic" or "cam". Resolves to true when allowed. */
  async function ask(kind) {
    const { run } = session.current;
    const isMic = kind === "mic";
    if (isMic) setIsAskingMic(true);
    const timer = isMic && isHandheld() && setTimeout(() => run === session.current.run && setProblems((old) => ({ ...old, mic: "waiting" })), NO_ANSWER_MS);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("getUserMedia is missing");
      const media = await openDevice({
        audio: kind === "mic" && MEDIA_CONSTRAINTS.audio,
        video: kind === "cam" && MEDIA_CONSTRAINTS.video,
      });
      if (run !== session.current.run) {
        media.getTracks().forEach((t) => t.stop());
        return false;
      }
      const [track] = media.getTracks();
      track.enabled = false; // switched on below, only if wanted
      session.current.tracks.push(track);
      // Unplugged, or permission taken back in the browser.
      watchEnd(kind, track);
      if (isMic) {
        setIsMicPaused(track.muted);
        ["mute", "unmute"].forEach((name) => track.addEventListener(name, () => session.current.mic === track && setIsMicPaused(track.muted)));
        session.current.mic = track;
      }
      setTracks((old) => ({ ...old, [kind]: track }));
      setProblems((old) => ({ ...old, [kind]: "" }));
      logJoin("permission", `${kind} allowed`);
      return true;
    } catch (err) {
      if (run !== session.current.run) return false;
      const problem = problemOf(err);
      logJoin("permission", `${kind}: ${problem} (${err.name}: ${err.message})`);
      setProblems((old) => ({ ...old, [kind]: problem }));
      return false;
    } finally {
      clearTimeout(timer);
      if (isMic && run === session.current.run) setIsAskingMic(false);
    }
  }

  /** The browser asks one question at a time, so a second press waits for the same answer. */
  function askOnce(kind) {
    const { pending } = session.current;
    // Phones: a question that was never answered must not hold back every later tap.
    const isStuck = pending[kind] && isHandheld() && performance.now() - pending[kind].startedAt > NO_ANSWER_MS;
    if (!pending[kind] || isStuck) {
      const answer = ask(kind).finally(() => pending[kind] === answer && delete pending[kind]);
      answer.startedAt = performance.now();
      pending[kind] = answer;
    }
    return pending[kind];
  }

  /** Phones: the mic is on, but the system gives no sound (after a phone call). Opens it again. */
  async function reopenPausedMic(track) {
    await new Promise((resolve) => setTimeout(resolve, PAUSED_CHECK_MS));
    if (session.current.mic !== track || !track.muted) return;
    track.stop();
    setTracks((old) => ({ ...old, mic: null }));
    await askOnce("mic");
  }

  function ready() {
    if (session.current.blank) return;
    session.current.blank = createBlankTracks();
    setBlank(session.current.blank);
  }

  function stop() {
    const old = session.current;
    session.current = { run: old.run + 1, pending: {}, tracks: [], blank: null };
    old.tracks.forEach((t) => t.stop());
    old.blank?.stop();
    setTracks({ mic: null, cam: null });
    setBlank(null);
    setProblems({});
    setMicWanted(false);
    setCamWanted(false);
    setIsMicPaused(false);
    setIsAskingMic(false);
    setIsFlipping(false);
    setFlipProblem("");
  }

  // Phones send the mic directly: they clean the voice themselves, and pause Web Audio, which would be silence.
  useEffect(() => (mic && !isHandheld() ? createMicProcessor(mic, setCleanMic) : undefined), [mic]);
  useEffect(() => {
    session.current.micWanted = micWanted;
  }, [micWanted]);
  // Allowed in the browser's settings meanwhile: the message goes away by itself.
  const isMicBlocked = problems.mic === "blocked";
  useEffect(() => {
    if (!isMicBlocked || !isHandheld()) return;
    let isGone = false;
    const check = async () => {
      const permission = await navigator.permissions?.query({ name: "microphone" }).catch(() => null);
      if (!isGone && permission?.state === "granted") setProblems((old) => ({ ...old, mic: "" }));
    };
    document.addEventListener("visibilitychange", check);
    const timer = setInterval(check, 2000);
    return () => {
      isGone = true;
      document.removeEventListener("visibilitychange", check);
      clearInterval(timer);
    };
  }, [isMicBlocked]);
  useEffect(() => () => setCleanMic(null), [mic]);
  useEffect(() => {
    if (mic) mic.enabled = micOn;
    if (cleanMic) cleanMic.enabled = micOn;
    if (cam) cam.enabled = camOn;
  }, [mic, cleanMic, cam, micOn, camOn]);
  useEffect(() => () => stop(), []);

  return {
    stream, // null until we are ready
    audioTrack, // what others get
    videoTrack,
    camTrack: cam,
    problems,
    micOn,
    camOn,
    /** For the phone's mic button: "on", "off", "asking", "paused", "muted" by the interviewer, or the problem. */
    micStatus: hostMuted ? "muted" : micOn ? (isMicPaused ? "paused" : "on") : isAskingMic ? "asking" : (!mic && problems.mic) || "off",
    canFlip: hasCameras && Boolean(cam),
    flipCam,
    isFlipping,
    flipProblem,
    closeFlipProblem: () => setFlipProblem(""),
    isMirrored: facingOf(cam) === "user", // I see a front camera like a mirror, but not a back camera
    hostMuted,
    setHostMuted,
    /** A participant pressed Join: asks for the mic, which stays off. Ends after the answer, whatever it is. */
    async start() {
      const { run } = session.current;
      if (!mic) await askOnce("mic");
      if (run === session.current.run) ready();
    },
    /** Ready without any question: the interviewer, or a participant who did not wait for the answer. */
    skip: ready,
    stop,
    async toggleMic() {
      if (hostMuted) return;
      if (mic) {
        setMicWanted((on) => !on);
        if (!micWanted && mic.muted && isHandheld()) reopenPausedMic(mic);
      } else if (await askOnce("mic")) setMicWanted(true);
    },
    async toggleCam() {
      if (cam) setCamWanted((on) => !on);
      else if (await askOnce("cam")) setCamWanted(true);
    },
  };
}
