import { ALL_FORMATS, AudioSampleSink, BlobSource, Input, VideoSampleSink } from "mediabunny";
import { RATE, reduceNoise } from "./dsp.js";
import { STR } from "../../strings.js";

const BLOCK = 4; // seconds of sound decoded at a time
const KEEP_BLOCKS = 24;
const MARGIN = 2048; // extra samples around a block, so noise reduction has no seams

export const openInput = (blob) => new Input({ source: new BlobSource(blob), formats: ALL_FORMATS });

/** Decodes [from, to) seconds to two channels at 48 kHz. Silent where there is no sound. */
export async function decodeSound(sink, sourceRate, from, to) {
  const first = Math.floor(from * sourceRate);
  const raw = [0, 1].map(() => new Float32Array(Math.ceil((to - from) * sourceRate) + 2));
  for await (const sample of sink.samples(Math.max(0, from), to)) {
    const start = Math.round(sample.timestamp * sourceRate) - first;
    const plane = new Float32Array(sample.numberOfFrames);
    for (let c = 0; c < 2; c++) {
      if (c < sample.numberOfChannels) sample.copyTo(plane, { planeIndex: c, format: "f32-planar" });
      const skip = Math.max(0, -start);
      const room = raw[c].length - Math.max(0, start);
      if (room > 0 && skip < plane.length) raw[c].set(plane.subarray(skip, skip + room), Math.max(0, start));
    }
    sample.close();
  }
  if (sourceRate === RATE) return raw.map((r) => r.subarray(0, Math.round((to - from) * RATE)));
  return raw.map((r) => Float32Array.from({ length: Math.round((to - from) * RATE) }, (_, i) => {
    const at = (i * sourceRate) / RATE;
    const k = Math.floor(at);
    return r[k] + ((r[k + 1] ?? r[k]) - r[k]) * (at - k);
  }));
}

/** Sound of all media, decoded in blocks when needed and kept for a while. */
export function createSoundReader(getMedia) {
  const sinks = new Map();
  const blocks = new Map();

  async function sinkFor(id) {
    if (!sinks.has(id)) {
      sinks.set(id, (async () => {
        const track = await openInput(getMedia(id).blob).getPrimaryAudioTrack();
        return track && (await track.canDecode()) ? { sink: new AudioSampleSink(track), rate: await track.getSampleRate() } : null;
      })());
    }
    return sinks.get(id);
  }

  async function load(id, index, denoise) {
    const source = await sinkFor(id);
    if (!source) return null;
    const from = index * BLOCK;
    const { noise } = getMedia(id);
    if (!denoise || !noise) return decodeSound(source.sink, source.rate, from, from + BLOCK);
    const wide = await decodeSound(source.sink, source.rate, from - MARGIN / RATE, from + BLOCK + MARGIN / RATE);
    return wide.map((c) => reduceNoise(c, noise, denoise / 100).slice(MARGIN, MARGIN + BLOCK * RATE));
  }

  function block(id, index, denoise) {
    const key = `${id} ${index} ${denoise}`;
    const found = blocks.get(key) || load(id, index, denoise);
    blocks.delete(key); // move to the newest place
    blocks.set(key, found);
    if (blocks.size > KEEP_BLOCKS) blocks.delete(blocks.keys().next().value);
    return found;
  }

  /** count samples from a sample position. loop: the media repeats. */
  return async function read(id, from, count, denoise = 0, loop = false) {
    const out = [new Float32Array(count), new Float32Array(count)];
    const size = BLOCK * RATE;
    const length = Math.floor((getMedia(id).duration || 0) * RATE);
    for (let done = 0; done < count; ) {
      let at = from + done;
      if (loop && length) at = ((at % length) + length) % length;
      if (at < 0) {
        done += Math.min(count - done, -at);
        continue;
      }
      if (at >= length) break;
      const index = Math.floor(at / size);
      const offset = at - index * size;
      const part = Math.min(count - done, size - offset, length - at);
      const data = await block(id, index, denoise);
      if (data) for (let c = 0; c < 2; c++) out[c].set(data[c].subarray(offset, offset + part), done);
      done += part;
    }
    return out;
  };
}

const REVERSE_STEP = 0.4; // seconds decoded at once when playing backwards

/** Frames of one clip, quick when times go steadily forwards or backwards. */
export async function createFrameReader(blob, isReverse) {
  const input = openInput(blob);
  const track = await input.getPrimaryVideoTrack();
  if (!track) throw new Error(STR.mediaReader.thisFileHasNoVideo);
  if (!(await track.canDecode())) throw new Error(STR.mediaReader.thisBrowserCannotDecodeThis);
  const sink = new VideoSampleSink(track);
  const width = await track.getDisplayWidth();
  const height = await track.getDisplayHeight();
  const canvasFor = (sample) => {
    const canvas = new OffscreenCanvas(width, height);
    sample.draw(canvas.getContext("2d"), 0, 0, width, height);
    return canvas;
  };
  const picture = new OffscreenCanvas(width, height);
  const pen = picture.getContext("2d");
  let iterator = null;
  let current = null;
  let next = null;
  let past = [];

  async function restart(time) {
    await close();
    iterator = sink.samples(Math.max(0, time));
    next = (await iterator.next()).value || null;
  }
  async function close() {
    current?.close();
    next?.close();
    current = next = null;
    await iterator?.return();
    iterator = null;
  }

  async function backwards(time) {
    let found = past.findLast((f) => f.t <= time + 1e-4);
    if (!found) {
      past = [];
      for await (const sample of sink.samples(Math.max(0, time - REVERSE_STEP), time + 0.001)) {
        past.push({ t: sample.timestamp, image: canvasFor(sample) });
        sample.close();
      }
      found = past.at(-1);
    }
    return found && { image: found.image, width, height };
  }

  async function forwards(time) {
    if (!iterator || (current && time < current.timestamp - 1e-3) || (next && time > next.timestamp + 2)) await restart(time);
    let changed = false;
    while (next && (!current || next.timestamp <= time + 1e-4)) {
      current?.close();
      current = next;
      next = (await iterator.next()).value || null;
      changed = true;
    }
    if (!current) return null;
    if (changed) current.draw(pen, 0, 0, width, height);
    return { image: picture, width, height };
  }

  return {
    get: (time) => (isReverse ? backwards(Math.max(0, time)) : forwards(Math.max(0, time))),
    async close() {
      await close();
      past = [];
      input.dispose();
    },
  };
}
