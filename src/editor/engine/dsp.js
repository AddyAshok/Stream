/** Sound processing: noise reduction and loudness. */
export const RATE = 48000;
const SIZE = 1024;
const HOP = SIZE / 2;
const WINDOW = Float32Array.from({ length: SIZE }, (_, i) => Math.sqrt(0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SIZE)));
const COS = Float32Array.from({ length: SIZE / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / SIZE));
const SIN = Float32Array.from({ length: SIZE / 2 }, (_, i) => Math.sin((2 * Math.PI * i) / SIZE));

function fft(re, im, inverse) {
  for (let i = 1, j = 0; i < SIZE; i++) {
    let bit = SIZE >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let length = 2; length <= SIZE; length <<= 1) {
    const half = length >> 1;
    const step = SIZE / length;
    for (let i = 0; i < SIZE; i += length) {
      for (let k = 0; k < half; k++) {
        const c = COS[k * step];
        const s = inverse ? SIN[k * step] : -SIN[k * step];
        const a = i + k;
        const b = a + half;
        const tr = re[b] * c - im[b] * s;
        const ti = re[b] * s + im[b] * c;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
      }
    }
  }
}

function spectrum(samples, at) {
  const re = new Float32Array(SIZE);
  const im = new Float32Array(SIZE);
  for (let i = 0; i < SIZE; i++) re[i] = (samples[at + i] || 0) * WINDOW[i];
  fft(re, im, false);
  return { re, im };
}

/** Collects sound frames and finds the steady background: how loud each pitch is in the quieter moments. */
export function createNoiseProfiler() {
  const frames = [];
  let seen = 0;
  return {
    add(samples) {
      for (let at = 0; at + SIZE <= samples.length; at += SIZE * 6) {
        seen += 1;
        // An even random sample of up to 300 frames, however long the recording is.
        const slot = frames.length < 300 ? frames.length : Math.floor(Math.random() * seen);
        if (slot >= 300) continue;
        const { re, im } = spectrum(samples, at);
        const size = Float32Array.from({ length: HOP + 1 }, (_, i) => Math.hypot(re[i], im[i]));
        if (size.some((v) => v > 1e-5)) frames[slot] = size;
      }
    },
    profile() {
      const used = frames.filter(Boolean);
      if (used.length < 10) return null;
      return Float32Array.from({ length: HOP + 1 }, (_, i) => used.map((f) => f[i]).sort((a, b) => a - b)[Math.floor(used.length * 0.2)]);
    },
  };
}

/** Turns down every pitch that is close to the background level. amount: 0 to 1. */
export function reduceNoise(samples, profile, amount) {
  const out = new Float32Array(samples.length + SIZE);
  const floor = 1 - 0.96 * amount;
  const strength = 1.5 + 2.5 * amount;
  const gain = new Float32Array(HOP + 1);
  for (let at = -HOP; at < samples.length; at += HOP) {
    const { re, im } = spectrum(samples, at);
    for (let i = 0; i <= HOP; i++) {
      const size = Math.hypot(re[i], im[i]) + 1e-9;
      const next = i < 2 ? floor : Math.max(floor, Math.min(1, 1.15 - (strength * profile[i]) / size));
      gain[i] = next > gain[i] ? next : gain[i] * 0.6 + next * 0.4; // opens fast, closes gently
    }
    for (let i = 0; i <= HOP; i++) {
      const g = (gain[Math.max(0, i - 1)] + gain[i] * 2 + gain[Math.min(HOP, i + 1)]) / 4;
      re[i] *= g;
      im[i] *= g;
      if (i && i < HOP) {
        re[SIZE - i] *= g;
        im[SIZE - i] *= g;
      }
    }
    fft(re, im, true);
    for (let i = 0; i < SIZE; i++) if (at + i >= 0) out[at + i] += (re[i] / SIZE) * WINDOW[i];
  }
  return out.subarray(0, samples.length);
}

/** Loudness in LUFS (ITU-R BS.1770, 48 kHz), the scale YouTube uses, and the highest peak. */
export function createLoudnessMeter() {
  const STAGES = [
    [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585],
    [1, -2, 1, -1.99004745483398, 0.99007225036621],
  ];
  const state = [0, 1].map(() => STAGES.map(() => [0, 0]));
  const STEP = RATE / 10;
  const steps = [];
  let sum = 0;
  let count = 0;
  let peak = 0;
  return {
    add(channels) {
      const [left, right] = channels;
      for (let i = 0; i < left.length; i++) {
        for (let c = 0; c < 2; c++) {
          let v = c ? right[i] : left[i];
          peak = Math.max(peak, Math.abs(v));
          for (let s = 0; s < 2; s++) {
            const [b0, b1, b2, a1, a2] = STAGES[s];
            const z = state[c][s];
            const y = b0 * v + z[0];
            z[0] = b1 * v - a1 * y + z[1];
            z[1] = b2 * v - a2 * y;
            v = y;
          }
          sum += v * v;
        }
        if (++count === STEP) {
          steps.push(sum / STEP);
          sum = count = 0;
        }
      }
    },
    result() {
      const blocks = [];
      for (let i = 0; i + 4 <= steps.length; i++) blocks.push((steps[i] + steps[i + 1] + steps[i + 2] + steps[i + 3]) / 4);
      const loudness = (list) => (list.length ? -0.691 + 10 * Math.log10(list.reduce((a, b) => a + b, 0) / list.length) : -Infinity);
      const audible = blocks.filter((b) => loudness([b]) > -70);
      const gate = loudness(audible) - 10;
      return { lufs: loudness(audible.filter((b) => loudness([b]) > gate)), peakDb: 20 * Math.log10(peak || 1e-6) };
    },
  };
}

/** Applies gain and keeps peaks under the ceiling by briefly turning the sound down. */
export function createLimiter(gainDb, ceilingDb) {
  const gain = 10 ** (gainDb / 20);
  const ceiling = 10 ** (ceilingDb / 20);
  let reduction = 1;
  return ([left, right]) => {
    for (let i = 0; i < left.length; i++) {
      const top = Math.max(Math.abs(left[i]), Math.abs(right[i])) * gain;
      const wanted = top > ceiling ? ceiling / top : 1;
      reduction = wanted < reduction ? wanted : Math.min(1, reduction + (1 - reduction) * 0.0004);
      left[i] *= gain * reduction;
      right[i] *= gain * reduction;
    }
  };
}
