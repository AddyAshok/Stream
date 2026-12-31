import { SAMPLE_RATE } from "./config.js";

/**
 * Runs beside the page. Learns how loud the room is while nobody speaks and turns the sound down
 * softly whenever it is close to that level, so hum and fans fade out between the words.
 */
const WORKLET = `
registerProcessor("class-noise", class extends AudioWorkletProcessor {
  constructor() { super(); this.floor = 0.002; this.gain = 1; this.hold = 0; }
  process([input], [output]) {
    if (!input.length) return true;
    let sum = 0;
    for (const v of input[0]) sum += v * v;
    const level = Math.sqrt(sum / input[0].length);
    // The floor follows quiet moments quickly and speech very slowly. Its limit is low, so a quiet voice is never taken for noise.
    this.floor += (level - this.floor) * (level < this.floor ? 0.05 : 0.0004);
    this.floor = Math.min(0.006, Math.max(0.0003, this.floor));
    if (level > this.floor * 2.5) this.hold = 130; // about a third of a second
    else if (this.hold > 0) this.hold--;
    const target = this.hold > 0 ? 1 : 0.2;
    const speed = target > this.gain ? 0.02 : 0.0006;
    for (let i = 0; i < input[0].length; i++) {
      this.gain += (target - this.gain) * speed;
      for (let c = 0; c < output.length; c++) output[c][i] = (input[c] || input[0])[i] * this.gain;
    }
    return true;
  }
});`;

/**
 * One sound track for the whole class: the mic (after noise cancellation) and the sound of the
 * shared tab together. It always exists, so either source can come and go during a recording.
 */
export function createSoundMix() {
  const context = new AudioContext({ sampleRate: SAMPLE_RATE });
  const out = new MediaStreamAudioDestinationNode(context, { channelCount: 2 });
  const analyser = new AnalyserNode(context, { fftSize: 2048 });
  analyser.connect(out);
  const samples = new Float32Array(2048);
  let micNodes = [];
  let screenNode = null;
  let isReady; // the worklet, loaded once
  const wake = () => (context.state === "closed" ? Promise.resolve() : context.resume().catch(() => {}));
  // Browsers stop the sound for example after sleep or a phone call.
  context.addEventListener("statechange", () => ["suspended", "interrupted"].includes(context.state) && wake());

  function loadWorklet() {
    if (!context.audioWorklet) return Promise.resolve(false);
    const url = URL.createObjectURL(new Blob([WORKLET], { type: "text/javascript" }));
    return context.audioWorklet.addModule(url).then(() => true, () => false).finally(() => URL.revokeObjectURL(url));
  }
  function setScreen(track) {
    screenNode?.disconnect();
    screenNode = track ? context.createMediaStreamSource(new MediaStream([track])) : null;
    screenNode?.connect(out);
  }
  function removeMic() {
    micNodes.forEach((node) => node.disconnect());
    micNodes = [];
  }

  return {
    track: out.stream.getAudioTracks()[0],
    /** Call from a click: browsers keep the sound off until then. */
    wake,
    /** track or null. */
    setScreen,
    /** Returns false when only the browser's own noise reduction is available. */
    async setMic(track, isClean) {
      const hasWorklet = isClean && (await (isReady ??= loadWorklet()));
      if (context.state === "closed" || track.readyState === "ended") return hasWorklet;
      removeMic();
      micNodes = [context.createMediaStreamSource(new MediaStream([track]))];
      if (isClean) micNodes.push(new BiquadFilterNode(context, { type: "highpass", frequency: 80 }));
      if (hasWorklet) micNodes.push(new AudioWorkletNode(context, "class-noise"));
      micNodes.forEach((node, i) => node.connect(micNodes[i + 1] || analyser));
      return hasWorklet;
    },
    removeMic,
    /** Loudness of the mic, 0 to 1. Exactly 0 means that nothing at all arrives. */
    level() {
      analyser.getFloatTimeDomainData(samples);
      return Math.min(1, Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length) * 5);
    },
    close() {
      removeMic();
      setScreen(null);
      context.close().catch(() => {});
    },
  };
}
