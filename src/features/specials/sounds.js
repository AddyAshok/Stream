import { openSound } from "../reactions/sound.js";

/** A tone that slides from one pitch to another. wobble: Hz of a quick shake of the pitch. */
const tone = (wave, from, to, at, length, loud = 1, wobble = 0) => ({ wave, from, to, at, length, loud, wobble });
/** Filtered noise: wind, rain, breath, bangs. swell: comes and goes slowly instead of starting hard. */
const noise = (filter, from, to, at, length, loud = 1, swell = false) => ({ filter, from, to, at, length, loud, swell });
const notes = (wave, list, step, length, loud = 1) => list.map((hz, i) => tone(wave, hz, hz, i * step, length, loud));
const chord = (wave, list, at, length, loud) => list.map((hz) => tone(wave, hz, hz, at, length, loud));

const FOOD = notes("sine", [659, 988], 0.24, 0.48);
const FANFARE = notes("triangle", [523, 659, 784, 1047], 0.14, 0.3);
const laugh = (count, low) => Array.from({ length: count }, (_, i) => tone("triangle", low + i * 45, low + 170 + i * 45, i * 0.11, 0.09));
const cry = (count, high) => Array.from({ length: count }, (_, i) => tone("triangle", high - i * 40, high * 0.55, i * 0.45, 0.42, 0.9, 9));
const dance = (wave) => [
  ...[0, 0.36, 0.72, 1.08].flatMap((at) => [tone("sine", 150, 45, at, 0.14, 1.6), noise("highpass", 7000, 7000, at + 0.18, 0.05, 0.35)]),
  ...[523, 659, 784, 659, 880, 784, 659, 784].map((hz, i) => tone(wave, hz, hz, i * 0.18, 0.15, wave === "square" ? 0.3 : 0.8)),
];

/**
 * The sound of every special, in one place. To use a recording instead, put the address of a file
 * here, for example laugh: "/sounds/laugh.mp3"; nothing else has to change.
 */
export const SOUNDS = {
  pizza: FOOD, burger: FOOD, sushi: FOOD, biryani: FOOD, cake: FOOD,
  crown: FANFARE, trophy: FANFARE, diamond: FANFARE, rocket: FANFARE, fire: FANFARE, star: FANFARE, heart: FANFARE, applause: FANFARE, party: FANFARE, medal: FANFARE, sparkle: FANFARE,
  shocked: FANFARE, mindblown: FANFARE, love: FANFARE, unicorn: FANFARE, surprise: FANFARE,

  storm: [
    noise("lowpass", 900, 700, 0, 1.5, 0.7, true),
    tone("sine", 60, 38, 0.3, 1.1, 1.6, 7), noise("lowpass", 260, 90, 0.32, 1.1, 2),
    noise("highpass", 2500, 1200, 0.3, 0.14, 1.3), noise("highpass", 3000, 1500, 1.4, 0.1, 1.3),
  ],
  heavyrain: [noise("lowpass", 2200, 1800, 0, 1.5, 0.8, true), noise("highpass", 5000, 5000, 0, 1.5, 0.15, true)],
  danceboy: dance("square"),
  dancegirl: dance("triangle"),

  happy: notes("sine", [659, 784, 1047], 0.1, 0.2),
  laugh: laugh(6, 420),
  rofl: laugh(8, 480),
  cry: cry(2, 560),
  sobbing: cry(3, 640),
  angry: [tone("sawtooth", 80, 210, 0, 0.6, 0.8, 24), noise("lowpass", 1200, 500, 0.5, 0.2, 1)],
  sleepy: [tone("sine", 130, 200, 0, 0.6, 1), tone("sine", 200, 110, 0.6, 0.8, 1), noise("bandpass", 500, 900, 0, 1.4, 0.35, true)],
  yawn: [tone("triangle", 170, 330, 0, 0.55, 0.9), tone("triangle", 330, 140, 0.55, 0.85, 0.9), noise("bandpass", 700, 1300, 0, 1.4, 0.4, true)],
  thinking: notes("sine", [440, 523, 494], 0.24, 0.26, 0.7),
  cool: [tone("square", 330, 660, 0, 0.22, 0.4)],
  wink: [tone("sine", 900, 1500, 0, 0.12)],
  kiss: [noise("bandpass", 1800, 900, 0, 0.06, 1.4), tone("sine", 600, 1400, 0.05, 0.14)],
  wow: [tone("sine", 300, 1300, 0, 0.42)],
  adore: [tone("sine", 392, 392, 0, 1.2, 0.8), tone("sine", 494, 494, 0.14, 1.1, 0.7), tone("sine", 587, 587, 0.28, 1, 0.7)],
  blush: [tone("sine", 260, 360, 0, 0.5, 0.7)],
  shy: [tone("sine", 340, 240, 0, 0.55, 0.7)],
  scared: [tone("triangle", 1000, 1250, 0, 0.8, 0.8, 17)],
  confused: [tone("triangle", 260, 620, 0, 0.2), tone("triangle", 620, 230, 0.2, 0.22), tone("triangle", 230, 480, 0.42, 0.24)],
  sick: [tone("sawtooth", 190, 95, 0, 0.9, 0.5, 6), noise("lowpass", 500, 250, 0.3, 0.5, 0.6)],
  nervous: Array.from({ length: 9 }, (_, i) => tone("square", 1300, 1200, i * 0.09, 0.03, 0.45)),
  starstruck: notes("sine", [784, 988, 1175, 1568, 1976, 2349], 0.07, 0.2),
  smirk: [noise("bandpass", 600, 1900, 0, 0.3, 1, true)],
  eyeroll: [noise("bandpass", 1900, 500, 0, 0.4, 1, true)],
  proud: [...chord("square", [392, 494, 587], 0, 0.2, 0.22), ...chord("square", [523, 659, 784], 0.22, 0.4, 0.22)],
  strong: [...chord("square", [196, 294, 392], 0, 0.18, 0.28), ...chord("square", [262, 392, 523], 0.2, 0.4, 0.28)],
  thumbsup: notes("sine", [784, 1175], 0.12, 0.3),
  thumbsdown: [tone("triangle", 440, 150, 0, 0.5)],
  pray: notes("sine", [523, 659, 784], 0.2, 0.6, 0.7),
  facepalm: [tone("triangle", 520, 160, 0, 0.32), tone("sine", 120, 45, 0.32, 0.2, 2), noise("lowpass", 700, 200, 0.32, 0.12, 1.2)],
  devil: chord("sawtooth", [110, 131, 165], 0, 1, 0.4),
  angel: notes("sine", [784, 988, 1175, 1568], 0.13, 0.5, 0.8),
  sneeze: [noise("highpass", 1200, 3500, 0, 0.22, 1.2), tone("sawtooth", 700, 250, 0.24, 0.13, 0.6), tone("sawtooth", 600, 180, 0.38, 0.17, 0.6)],
  bored: [tone("square", 165, 160, 0, 1.1, 0.35)],
};

const LOUDNESS = 0.12; // quiet enough not to cover voices, like the other reactions
let noiseBuffer = null;

function makeNoise(context) {
  noiseBuffer = context.createBuffer(1, context.sampleRate * 1.6, context.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
}

function playStep(context, output, step) {
  const start = context.currentTime + 0.02 + step.at;
  const end = start + step.length;
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(step.loud, start + (step.swell ? step.length * 0.35 : Math.min(0.01, step.length / 4)));
  if (step.swell) gain.gain.linearRampToValueAtTime(0.0001, end);
  else gain.gain.setTargetAtTime(0.0001, start + step.length * 0.4, step.length * 0.17);
  gain.connect(output);

  let source;
  if (step.wave) {
    source = context.createOscillator();
    source.type = step.wave;
    source.frequency.setValueAtTime(step.from, start);
    source.frequency.exponentialRampToValueAtTime(step.to, end);
    if (step.wobble) {
      const shake = context.createOscillator();
      const depth = context.createGain();
      shake.frequency.value = step.wobble;
      depth.gain.value = step.from * 0.06;
      shake.connect(depth).connect(source.frequency);
      shake.start(start);
      shake.stop(end);
    }
    source.connect(gain);
  } else {
    if (!noiseBuffer) makeNoise(context);
    source = context.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = context.createBiquadFilter();
    filter.type = step.filter;
    filter.frequency.setValueAtTime(step.from, start);
    filter.frequency.exponentialRampToValueAtTime(step.to, end);
    source.connect(filter).connect(gain);
  }
  source.start(start);
  source.stop(end);
  return source;
}

/** volume: 0 to 1; 0 when this person's sound is off. */
export function playSpecialSound(id, volume) {
  const sound = SOUNDS[id];
  const context = openSound();
  if (!sound || !volume || !context) return;
  if (typeof sound === "string") {
    const file = new Audio(sound);
    file.volume = volume;
    file.play().catch(() => {});
    return;
  }
  const output = context.createGain();
  output.gain.value = LOUDNESS * volume;
  output.connect(context.destination);
  const last = sound.reduce((a, b) => (b.at + b.length > a.at + a.length ? b : a));
  for (const step of sound) {
    const source = playStep(context, output, step);
    if (step === last) source.onended = () => output.disconnect();
  }
}
