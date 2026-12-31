import { useCallback, useEffect, useRef, useState } from "react";
import { CAN_CHOOSE_OUTPUT, createCallAudio } from "../lib/callAudio.js";
import { STR } from "../strings.js";

const STORAGE_KEY = "call-audio";
const NORMAL = { volume: 1, isMuted: false };
const clamp = (value) => Math.min(1, Math.max(0, value));

function readSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    return { outputId: String(saved.outputId || ""), volume: Number.isFinite(saved.volume) ? clamp(saved.volume) : 1 };
  } catch {
    return { outputId: "", volume: 1 };
  }
}

/**
 * The one place for everything about the sound I hear. Nothing here is sent to anyone.
 * tiles: people and the shared screen. isActive: false once the call is over.
 */
export function useCallAudio({ tiles, isActive, onError }) {
  const [saved, setSaved] = useState(readSaved); // output device and volume, kept for the next call
  const [people, setPeople] = useState({}); // id -> { volume, isMuted }
  const [isAllMuted, setIsAllMuted] = useState(false);
  const [isSilent, setIsSilent] = useState(false);
  const [devices, setDevices] = useState([]);
  const [isRunning, setIsRunning] = useState(false);
  const [message, setMessage] = useState(""); // for screen readers
  const engine = useRef(null);

  const remote = tiles.filter((t) => !t.isLocal && (!t.isScreen || t.audioTrack));
  const hasRemote = isActive && remote.length > 0;
  const of = (id) => people[id] || NORMAL;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      // Storage is blocked: the choice lasts until the page is closed.
    }
  }, [saved]);

  // ---- Sound graph ----
  useEffect(() => {
    if (!hasRemote) return;
    try {
      engine.current = createCallAudio({ onRunning: setIsRunning });
    } catch {
      return; // no Web Audio: the tiles play the sound
    }
    return () => {
      engine.current.close();
      engine.current = null;
      setIsRunning(false);
    };
  }, [hasRemote]);
  useEffect(() => {
    // hostMuted is also silenced here, so a modified app cannot get around the interviewer's mute.
    engine.current?.sync(remote.filter((t) => t.audioTrack).map((t) => ({
      id: t.id, track: t.audioTrack, volume: t.hostMuted || of(t.id).isMuted ? 0 : of(t.id).volume,
    })));
  });
  useEffect(() => {
    engine.current?.setMaster(isAllMuted ? 0 : saved.volume);
  }, [hasRemote, isAllMuted, saved.volume]);
  useEffect(() => {
    engine.current?.setSilent(isSilent);
  }, [hasRemote, isSilent]);

  // ---- Output device ----
  useEffect(() => {
    const media = navigator.mediaDevices;
    if (!CAN_CHOOSE_OUTPUT || !isActive || !media?.enumerateDevices) return;
    let isGone = false;
    const list = async () => {
      const all = await media.enumerateDevices().catch(() => []);
      // "default" and "communications" repeat a real device; "System default" stands for them.
      const found = all.filter((d) => d.kind === "audiooutput" && d.deviceId && !["default", "communications"].includes(d.deviceId));
      if (!isGone) setDevices(found.map((d, i) => ({ id: d.deviceId, name: d.label || STR.useCallAudio.speaker(i + 1) })));
    };
    list();
    media.addEventListener("devicechange", list);
    return () => {
      isGone = true;
      media.removeEventListener("devicechange", list);
    };
  }, [isActive, hasRemote]);
  // A saved device that is unplugged stays saved: sound uses the system's choice until it is back.
  const outputId = devices.some((d) => d.id === saved.outputId) ? saved.outputId : "";
  useEffect(() => {
    const used = engine.current;
    used?.setOutput(outputId).catch((err) => {
      if (used !== engine.current) return; // the call ended meanwhile
      setSaved((old) => ({ ...old, outputId: "" }));
      onError(STR.useCallAudio.theSoundCouldNotBe(err.message));
    });
  }, [hasRemote, outputId]);

  // The next call starts with everyone audible.
  useEffect(() => {
    if (isActive) return;
    setPeople({});
    setIsAllMuted(false);
    setIsSilent(false);
    setMessage("");
  }, [isActive]);

  // ---- Actions ----
  const change = (id, next) => setPeople((old) => ({ ...old, [id]: { ...(old[id] || NORMAL), ...next } }));
  const isOff = (id) => of(id).isMuted || of(id).volume === 0;
  const toggleAll = useCallback(() => {
    setIsAllMuted(!isAllMuted);
    setMessage(isAllMuted ? STR.useCallAudio.incomingAudioIsOn : STR.useCallAudio.allIncomingAudioIsMuted);
  }, [isAllMuted]);
  const toggleSilent = useCallback(() => {
    setIsSilent(!isSilent);
    setMessage(isSilent ? STR.useCallAudio.silentModeIsOff : STR.useCallAudio.silentModeIsOn);
  }, [isSilent]);

  useEffect(() => {
    if (!hasRemote) return;
    function onKeyDown(e) {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const { target } = e;
      const isTyping = target.isContentEditable || /^(TEXTAREA|SELECT)$/.test(target.tagName) || (target.tagName === "INPUT" && !["range", "checkbox", "radio"].includes(target.type));
      if (isTyping || target.closest?.("dialog")) return;
      const key = e.key.toLowerCase();
      if (key === "m") toggleAll();
      else if (key === "s") toggleSilent();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hasRemote, toggleAll, toggleSilent]);

  // The browser holds the sound back until the person touches the page.
  const isBlocked = hasRemote && !isRunning && !isSilent;
  const [needsTap, setNeedsTap] = useState(false);
  useEffect(() => {
    setNeedsTap(false);
    if (!isBlocked) return;
    const id = setTimeout(() => setNeedsTap(true), 1500);
    return () => clearTimeout(id);
  }, [isBlocked]);

  const isPlayedByTiles = !isRunning && !isSilent;
  return {
    hasRemote, needsTap, isAllMuted, isSilent, message, devices, outputId,
    canChooseOutput: CAN_CHOOSE_OUTPUT && devices.length > 0,
    volume: saved.volume,
    people: remote.map((t) => ({ id: t.id, name: t.isScreen ? STR.useCallAudio.sSharedScreen(t.name) : t.name, volume: of(t.id).volume, isOff: isOff(t.id) })),
    isOff,
    /** What a tile's own <video> plays: normally nothing, see lib/callAudio.js. */
    tileVolume: (id) => (isPlayedByTiles && !isAllMuted && !of(id).isMuted ? of(id).volume * saved.volume : 0),
    /** I changed what this computer plays, so the tab's sound is not good enough for a recording. */
    isChanged: isSilent || isAllMuted || saved.volume < 1 || Boolean(outputId) || remote.some((t) => isOff(t.id) || of(t.id).volume < 1),
    toggleAll,
    toggleSilent,
    setVolume: (volume) => setSaved((old) => ({ ...old, volume: clamp(volume) })),
    setOutput: (id) => setSaved((old) => ({ ...old, outputId: id })),
    setPersonVolume: (id, volume) => change(id, { volume: clamp(volume), isMuted: false }),
    togglePerson(id, name) {
      const wasOff = isOff(id);
      // Unmuting brings the earlier volume back; after sliding to 0 there is none, so use full volume.
      change(id, wasOff ? { isMuted: false, volume: of(id).volume || 1 } : { isMuted: true });
      setMessage(wasOff ? STR.useCallAudio.isOnForYou(name) : STR.useCallAudio.isMutedForYou(name));
    },
  };
}
