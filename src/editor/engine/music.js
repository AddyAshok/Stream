/** Background music made by this app itself from simple instruments, so there is no license to worry about. */
const N = (name) => 440 * 2 ** ((["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"].indexOf(name.slice(0, -1)) - 9) / 12 + Number(name.at(-1)) - 4);
export const TRACKS = [
  { name: "Calm Focus", mood: "Soft, slow", bpm: 72, wave: "sine", drums: 0, chords: [["C3", "E4", "G4", "B4"], ["A2", "C4", "E4", "G4"], ["F2", "A3", "C4", "E4"], ["G2", "B3", "D4", "F4"]] },
  { name: "Bright Start", mood: "Happy, upbeat", bpm: 112, wave: "triangle", drums: 2, chords: [["C3", "E4", "G4", "C5"], ["G2", "B3", "D4", "G4"], ["A2", "C4", "E4", "A4"], ["F2", "A3", "C4", "F4"]] },
  { name: "Night Drive", mood: "Electronic", bpm: 100, wave: "sawtooth", drums: 2, chords: [["A2", "C4", "E4", "A4"], ["F2", "A3", "C4", "F4"], ["C3", "E4", "G4", "C5"], ["G2", "B3", "D4", "G4"]] },
  { name: "Corporate Glow", mood: "Business, clean", bpm: 96, wave: "triangle", drums: 1, chords: [["D3", "F#4", "A4", "D5"], ["A2", "C#4", "E4", "A4"], ["B2", "D4", "F#4", "B4"], ["G2", "B3", "D4", "G4"]] },
  { name: "Deep Thought", mood: "Serious", bpm: 64, wave: "sine", drums: 0, chords: [["D3", "F4", "A4", "C5"], ["A#2", "D4", "F4", "A4"], ["G2", "A#3", "D4", "F4"], ["A2", "C#4", "E4", "G4"]] },
  { name: "Reel Energy", mood: "Fast, for reels", bpm: 128, wave: "sawtooth", drums: 3, chords: [["E3", "G4", "B4", "E5"], ["C3", "E4", "G4", "C5"], ["G2", "B3", "D4", "G4"], ["D3", "F#4", "A4", "D5"]] },
];

export async function makeMusic({ bpm, wave, drums, chords }) {
  const beat = 60 / bpm;
  const bars = 16;
  const seconds = bars * 4 * beat;
  const rate = 44100;
  const ctx = new OfflineAudioContext(2, Math.round(seconds * rate), rate);
  const master = new GainNode(ctx, { gain: 0.5 });
  master.connect(new DynamicsCompressorNode(ctx, { threshold: -18, ratio: 4 })).connect(ctx.destination);
  const tone = (frequency, at, length, level, type, pan = 0, cutoff = 2400) => {
    const oscillator = new OscillatorNode(ctx, { type, frequency });
    const gain = new GainNode(ctx, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + Math.min(0.08, length / 4));
    gain.gain.setValueAtTime(level, at + length * 0.6);
    gain.gain.linearRampToValueAtTime(0, Math.min(seconds, at + length));
    oscillator.connect(new BiquadFilterNode(ctx, { type: "lowpass", frequency: cutoff })).connect(gain).connect(new StereoPannerNode(ctx, { pan })).connect(master);
    oscillator.start(at);
    oscillator.stop(Math.min(seconds, at + length));
  };
  const noise = ctx.createBuffer(1, rate / 5, rate);
  noise.getChannelData(0).forEach((_, i, data) => (data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 6));
  const hit = (at, level, frequency) => {
    const source = new AudioBufferSourceNode(ctx, { buffer: noise });
    source.connect(new BiquadFilterNode(ctx, { type: "highpass", frequency })).connect(new GainNode(ctx, { gain: level })).connect(master);
    source.start(at);
  };
  const kick = (at) => {
    const oscillator = new OscillatorNode(ctx, { frequency: 120 });
    const gain = new GainNode(ctx, { gain: 0.8 });
    oscillator.frequency.exponentialRampToValueAtTime(42, at + 0.12);
    oscillator.frequency.setValueAtTime(120, at);
    gain.gain.setValueAtTime(0.8, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.28);
    oscillator.connect(gain).connect(master);
    oscillator.start(at);
    oscillator.stop(at + 0.3);
  };
  for (let bar = 0; bar < bars; bar++) {
    const at = bar * 4 * beat;
    const [bass, ...notes] = chords[bar % 4].map(N);
    notes.forEach((f, i) => tone(f, at, 4 * beat, 0.09, wave, (i - 1) * 0.5, wave === "sawtooth" ? 1100 : 2600));
    for (let b = 0; b < 4; b++) {
      if (drums) tone(bass, at + b * beat, beat * 0.9, 0.22, "triangle", 0, 500);
      if (drums && (drums > 1 || b % 2 === 0)) kick(at + b * beat);
      if (drums > 1 && b % 2) hit(at + b * beat, 0.35, 1500);
      if (drums) hit(at + (b + 0.5) * beat, 0.12, 7000);
      for (let e = 0; e < 2; e++) {
        if (drums === 0 && e) continue;
        const note = notes[(b * 2 + e + bar) % notes.length];
        tone(note * 2, at + (b + e / 2) * beat, beat * (drums ? 0.45 : 1.6), 0.06, "triangle", e ? 0.3 : -0.3);
      }
    }
    if (!drums) tone(bass, at, 4 * beat, 0.2, "sine");
  }
  return toWav(await ctx.startRendering());
}

function toWav(buffer) {
  const [left, right] = [buffer.getChannelData(0), buffer.getChannelData(1)];
  const view = new DataView(new ArrayBuffer(44 + left.length * 4));
  const text = (at, value) => [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + left.length * 4, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, left.length * 4, true);
  for (let i = 0; i < left.length; i++) {
    view.setInt16(44 + i * 4, Math.max(-1, Math.min(1, left[i])) * 32767, true);
    view.setInt16(46 + i * 4, Math.max(-1, Math.min(1, right[i])) * 32767, true);
  }
  return new Blob([view], { type: "audio/wav" });
}
