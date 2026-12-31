import { RATE } from "./dsp.js";
import { hasSound } from "./model.js";
import { clamp, itemEnd, sourceTime, valueAt } from "./time.js";

export const LEVEL_RATE = 20; // loudness readings per second of media
const GRAIN = 2048;
const HOP = GRAIN / 2;
const SEEK = 400;
const HANN = Float32Array.from({ length: GRAIN }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / GRAIN));

/** Mixes the project's sound. The preview and the export both use render(). */
export function createMixer(read, getMedia) {
  const nudges = new Map(); // clip and speed -> how far each grain moved to line up with the last one

  /** Changed speed at the normal pitch: short overlapping grains, each lined up with the one before. */
  async function stretched(item, from, count) {
    const out = [new Float32Array(count), new Float32Array(count)];
    const key = `${item.id} ${item.in} ${item.duration} ${item.speed}`;
    if (!nudges.has(key)) nudges.set(key, new Map());
    const moved = nudges.get(key);
    const place = (k) => Math.round(sourceTime(item, (k * HOP) / RATE) * RATE);
    for (let k = Math.floor(from / HOP) - 1; k * HOP < from + count; k++) {
      if (k < 0) continue;
      const wide = await read(item.mediaId, place(k) - SEEK, GRAIN + SEEK * 2, item.denoise, item.loop);
      if (!moved.has(k)) {
        let best = 0;
        if (moved.has(k - 1)) {
          const tail = (await read(item.mediaId, place(k - 1) + moved.get(k - 1) + HOP, HOP, item.denoise, item.loop))[0];
          let top = -Infinity;
          for (let shift = -SEEK; shift <= SEEK; shift += 4) {
            let match = 0;
            let power = 1e-6;
            for (let i = 0; i < HOP; i += 4) {
              const v = wide[0][SEEK + shift + i];
              match += v * tail[i];
              power += v * v;
            }
            const score = match / Math.sqrt(power);
            if (score > top) [top, best] = [score, shift];
          }
        }
        moved.set(k, best);
      }
      const shift = SEEK + moved.get(k);
      const at = k * HOP - from;
      for (let c = 0; c < 2; c++) {
        for (let i = Math.max(0, -at); i < GRAIN && at + i < count; i++) out[c][at + i] += wide[c][shift + i] * HANN[i];
      }
    }
    return out;
  }

  /** Plain re-reading: normal speed, backwards, or pitch that follows the speed. */
  async function resampled(item, from, count) {
    if (item.speed.length === 1 && item.speed[0] === 1 && !item.reverse) {
      return read(item.mediaId, Math.round(item.in * RATE) + from, count, item.denoise, item.loop);
    }
    const position = (i) => sourceTime(item, (from + i) / RATE) * RATE;
    const [a, b] = [position(0), position(count)];
    const low = Math.floor(Math.min(a, b)) - 1;
    const data = await read(item.mediaId, low, Math.ceil(Math.abs(b - a)) + 4, item.denoise, item.loop);
    return data.map((channel) => {
      const out = new Float32Array(count);
      const STEP = 64;
      for (let i = 0; i < count; i += STEP) {
        const start = position(i);
        const slope = (position(i + STEP) - start) / STEP;
        for (let j = i; j < Math.min(count, i + STEP); j++) {
          const at = start + slope * (j - i) - low;
          const k = Math.floor(at);
          out[j] = (channel[k] || 0) + ((channel[k + 1] || 0) - (channel[k] || 0)) * (at - k);
        }
      }
      return out;
    });
  }

  const audibleItems = (project) => {
    const silent = new Set(project.tracks.filter((t) => t.muted).map((t) => t.id));
    return project.items.filter((item) => hasSound(item) && !silent.has(item.trackId) && getMedia(item.mediaId)?.hasAudio);
  };

  /** 0 to 1: is someone speaking around this time? Averaged, so the music moves smoothly. */
  function speechAt(items, time) {
    let sum = 0;
    for (let k = -4; k <= 6; k++) {
      const t = time + k * 0.07;
      const isSpeech = items.some((item) => {
        if (item.isMusic || t < item.start || t >= itemEnd(item)) return false;
        const { levels } = getMedia(item.mediaId);
        const level = levels?.[Math.floor(sourceTime(item, t - item.start) * LEVEL_RATE)] || 0;
        return level * valueAt(item, "volume", t - item.start) > 0.012;
      });
      sum += isSpeech ? 1 : 0;
    }
    return sum / 11;
  }

  /** count samples of the mix, from a sample position on the timeline. */
  return async function render(project, from, count, { onlySpeech = false } = {}) {
    const mix = [new Float32Array(count), new Float32Array(count)];
    const items = audibleItems(project);
    for (const item of items) {
      if (onlySpeech && item.isMusic) continue;
      const begin = Math.round(item.start * RATE);
      const first = Math.max(from, begin);
      const last = Math.min(from + count, Math.round(itemEnd(item) * RATE));
      if (last <= first) continue;
      const isStretched = item.keepPitch && !item.reverse && !item.loop && item.speed.some((s) => s !== 1);
      const data = await (isStretched ? stretched : resampled)(item, first - begin, last - first);
      const gainAt = (sample) => {
        const local = (sample - begin) / RATE;
        let gain = valueAt(item, "volume", local);
        if (item.fadeIn) gain *= clamp(local / item.fadeIn, 0, 1);
        if (item.fadeOut) gain *= clamp((item.duration - local) / item.fadeOut, 0, 1);
        if (item.duck) gain *= 10 ** ((-24 * (item.duck / 100) * speechAt(items, sample / RATE)) / 20);
        return gain;
      };
      const STEP = 480;
      let gain = gainAt(first);
      for (let s = first; s < last; s += STEP) {
        const next = gainAt(Math.min(last, s + STEP));
        for (let i = s; i < Math.min(last, s + STEP); i++) {
          const g = gain + ((next - gain) * (i - s)) / STEP;
          mix[0][i - from] += data[0][i - first] * g;
          mix[1][i - from] += data[1][i - first] * g;
        }
        gain = next;
      }
    }
    return mix;
  };
}
