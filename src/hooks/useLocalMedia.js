import { useEffect, useMemo, useRef, useState } from "react";
import { MEDIA_CONSTRAINTS } from "../config.js";
import { createBlankTracks } from "../lib/blankTracks.js";
import { logJoin } from "../lib/joinLog.js";
import { createMicProcessor } from "../lib/micProcessor.js";

const MIC_TEXT = {
  blocked: "Mic blocked. You can listen, and you can allow mic in browser settings to speak.",
  missing: "No mic found. You can listen. To speak, connect a mic and press the mic button.",
  busy: "Another app is using the mic. You can listen. To speak, close that app and press the mic button.",
  unsupported: "This browser cannot use the mic. You can listen. To speak, open the link in Chrome or Safari.",
  insecure: "The mic needs a secure link. You can listen. To speak, open the link that starts with https://",
};
const CAMERA_TEXT = {
  blocked: "Camera is blocked.",
  missing: "No camera found.",
  busy: "Another app is using the camera.",
  unsupported: "This browser cannot use the camera.",
  insecure: "The camera needs a link that starts with https://",
};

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
  return `${CAMERA_TEXT[cam]} ${isJoined ? "You can continue with mic only." : "Joining with mic only."}`;
}

/**
 * My mic and camera. Nothing is requested until start(), toggleMic() or toggleCam(), and a refusal
 * never stops the meeting: silence and a black picture are sent instead.
 * A participant starts with both off; the interviewer with both on.
 */
export function useLocalMedia({ isHost }) {
  const [tracks, setTracks] = useState({ mic: null, cam: null });
  const [cleanMic, setCleanMic] = useState(null); // the mic after voice clean-up
  const [blank, setBlank] = useState(null); // set once we are ready to join
  const [problems, setProblems] = useState({}); // { mic, cam } -> why it is not available
  const [micWanted, setMicWanted] = useState(isHost);
  const [camWanted, setCamWanted] = useState(isHost);
  const [hostMuted, setHostMuted] = useState(false);
  const session = useRef({ run: 0, pending: {}, tracks: [], blank: null });

  const { mic, cam } = tracks;
  const micOn = Boolean(mic) && micWanted && !hostMuted;
  const camOn = Boolean(cam) && camWanted;
  const stream = useMemo(() => (blank ? new MediaStream([mic, cam].filter(Boolean)) : null), [blank, mic, cam]);
  const audioTrack = blank && (cleanMic || mic || blank.audio);
  const videoTrack = blank && (cam || blank.video);

  /** kinds: ["mic"], ["cam"] or both in one question. Resolves to true when allowed. */
  async function ask(kinds) {
    const { run } = session.current;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("getUserMedia is missing");
      const media = await navigator.mediaDevices.getUserMedia({
        audio: kinds.includes("mic") && MEDIA_CONSTRAINTS.audio,
        video: kinds.includes("cam") && MEDIA_CONSTRAINTS.video,
      });
      if (run !== session.current.run) {
        media.getTracks().forEach((t) => t.stop());
        return false;
      }
      const found = {};
      for (const track of media.getTracks()) {
        const kind = track.kind === "audio" ? "mic" : "cam";
        track.enabled = false; // switched on below, only if wanted
        found[kind] = track;
        session.current.tracks.push(track);
        // Unplugged, or permission taken back in the browser.
        track.addEventListener("ended", () => {
          logJoin("permission", `${kind} stopped by the device or browser`);
          setTracks((old) => (old[kind] === track ? { ...old, [kind]: null } : old));
        });
      }
      setTracks((old) => ({ ...old, ...found }));
      setProblems((old) => ({ ...old, ...Object.fromEntries(kinds.map((k) => [k, ""])) }));
      logJoin("permission", `${kinds.join(" and ")} allowed`);
      return true;
    } catch (err) {
      if (run !== session.current.run) return false;
      const problem = problemOf(err);
      logJoin("permission", `${kinds.join(" and ")}: ${problem} (${err.name}: ${err.message})`);
      if (kinds.length === 1) setProblems((old) => ({ ...old, [kinds[0]]: problem }));
      return false;
    }
  }

  /** The browser asks one question at a time, so a second press waits for the same answer. */
  function askOnce(kind) {
    const { pending } = session.current;
    pending[kind] ??= ask([kind]).finally(() => delete pending[kind]);
    return pending[kind];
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
    setMicWanted(isHost);
    setCamWanted(isHost);
  }

  useEffect(() => (mic ? createMicProcessor(mic, setCleanMic) : undefined), [mic]);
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
    hostMuted,
    setHostMuted,
    /** Asks for what is needed to join. Ends after the answer, whatever it is. */
    async start() {
      const { run } = session.current;
      if (isHost && !(await ask(["mic", "cam"]))) {
        await askOnce("mic");
        await askOnce("cam");
      } else if (!isHost && !mic) await askOnce("mic");
      if (run === session.current.run) ready();
    },
    /** Join now, without waiting for the browser's question. */
    skip: ready,
    stop,
    async toggleMic() {
      if (hostMuted) return;
      if (mic) setMicWanted((on) => !on);
      else if (await askOnce("mic")) setMicWanted(true);
    },
    async toggleCam() {
      if (cam) setCamWanted((on) => !on);
      else if (await askOnce("cam")) setCamWanted(true);
    },
  };
}
