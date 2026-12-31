const SMOOTH_SECONDS = 0.02; // no clicks when the volume changes
const elementHasSink = typeof HTMLMediaElement !== "undefined" && "setSinkId" in HTMLMediaElement.prototype;
const contextHasSink = typeof AudioContext !== "undefined" && "setSinkId" in AudioContext.prototype;

/** False where the browser gives no choice of speaker (for example many phones). */
export const CAN_CHOOSE_OUTPUT = contextHasSink || elementHasSink;

let unlocked = null;

/** Call from a tap: iPhones only allow sound that was started by one, and Join is the last sure tap. */
export function unlockCallAudio() {
  if (unlocked) return;
  try {
    unlocked = new AudioContext({ latencyHint: "interactive" });
    unlocked.resume().catch(() => {});
  } catch {
    // No Web Audio: the tiles play the sound.
  }
}

/**
 * Plays everyone's sound: remote track -> own gain -> master gain -> speaker.
 * The tiles' <video> elements stay muted; only this graph is heard. onRunning(false) means the
 * browser has not allowed Web Audio yet, so the tiles must play the sound themselves for now.
 */
export function createCallAudio({ onRunning }) {
  const context = unlocked || new AudioContext({ latencyHint: "interactive" });
  unlocked = null;
  const master = context.createGain();
  const channels = new Map(); // id -> { track, source, gain }
  let player = null; // <audio> with setSinkId, only where AudioContext has none
  let isSilent = false;
  master.connect(context.destination);

  const report = () => onRunning(context.state === "running");
  const wake = () => {
    if (!isSilent && context.state !== "running" && context.state !== "closed") context.resume().catch(() => {});
  };
  context.addEventListener("statechange", report);
  // Browsers may hold sound back until the first tap or key, and phones pause it during a phone call.
  const events = ["pointerdown", "click", "keydown", "focus"]; // iPhones accept only "click"
  events.forEach((name) => window.addEventListener(name, wake));
  report();
  wake();

  const setGain = (node, value) => {
    node.gain.setTargetAtTime(value, context.currentTime, SMOOTH_SECONDS);
  };

  function remove(id) {
    const channel = channels.get(id);
    channel.source.disconnect();
    channel.gain.disconnect();
    channels.delete(id);
  }

  return {
    /** list: [{ id, track, volume }] for everyone who can be heard now. */
    sync(list) {
      for (const [id, { track }] of channels) {
        if (!list.some((c) => c.id === id && c.track === track)) remove(id);
      }
      for (const { id, track, volume } of list) {
        if (channels.has(id)) {
          setGain(channels.get(id).gain, volume);
          continue;
        }
        const source = context.createMediaStreamSource(new MediaStream([track]));
        const gain = new GainNode(context, { gain: volume });
        source.connect(gain).connect(master);
        channels.set(id, { track, source, gain });
      }
    },
    setMaster: (volume) => setGain(master, volume),
    /** Silent stops playback completely; the call and the pictures go on. */
    setSilent(next) {
      isSilent = next;
      if (next) context.suspend().catch(() => {});
      else wake();
    },
    /** "" is the system's own choice, which follows headphones by itself. */
    async setOutput(deviceId) {
      if (contextHasSink) return context.setSinkId(deviceId);
      if (!elementHasSink || (!deviceId && !player)) return;
      if (!player) {
        const out = context.createMediaStreamDestination();
        const element = new Audio();
        element.srcObject = out.stream;
        await element.setSinkId(deviceId);
        await element.play();
        player = element;
        master.disconnect();
        master.connect(out);
        return;
      }
      await player.setSinkId(deviceId);
    },
    close() {
      events.forEach((name) => window.removeEventListener(name, wake));
      context.removeEventListener("statechange", report);
      [...channels.keys()].forEach(remove);
      if (player) player.srcObject = null;
      context.close();
    },
  };
}
