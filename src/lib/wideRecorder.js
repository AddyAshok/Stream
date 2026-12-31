import { RECORDING } from "../config.js";
import { STR } from "../strings.js";
import { saveRecording } from "./formatRecorder.js";

const AVERAGE_OF = 50; // pieces of sound, about half a second
const MAX_APART = 30; // ms between sound and picture; more is corrected at once
const MAX_SLEW = 0.001; // below that, the picture follows the sound clock by at most 1 ms per second: nobody sees it
const OTHER_CLOCK = 5000; // ms; a browser with another clock in its sound
const HEAD = 65536;

/** Collects a file that is written in order, apart from small corrections near its start. */
function createFile() {
  let head = new Uint8Array(0); // stays in memory for the corrections
  const parts = [];
  let end = 0;
  const writable = new WritableStream({
    write({ data, position }) {
      if (position < end) {
        if (position + data.length > head.length) throw new Error("The recording file was written out of order.");
        return head.set(data, position);
      }
      if (position > end) throw new Error("The recording file has a hole.");
      end += data.length;
      if (head.length >= HEAD) return parts.push(new Blob([data])); // the browser keeps large ones on the disk
      const longer = new Uint8Array(head.length + data.length);
      longer.set(head);
      longer.set(data, head.length);
      head = longer;
    },
  });
  return { writable, toBlob: () => new Blob([head, ...parts], { type: "video/mp4" }) };
}

/**
 * Records the 16:9 picture that wideStage.js has already encoded, together with the sound.
 * MediaRecorder leaves out pictures while the computer is busy; here every picture has its place.
 * Same use as createFormatRecorder. source: wideStage.js with isEncoded.
 */
export function createWideRecorder({ format, source, audioTrack, onStop, onError }) {
  const { AudioSample, AudioSampleSource, EncodedPacket, EncodedVideoPacketSource, Mp4OutputFormat, Output, StreamTarget } = source.library;
  const file = createFile();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: false }), target: new StreamTarget(file.writable) });
  const video = new EncodedVideoPacketSource("avc");
  const sound = new AudioSampleSource({ codec: source.audioCodec, bitrate: RECORDING.audioBitrate[format] });
  output.addVideoTrack(video);
  output.addAudioTrack(sound);
  // Both kinds wait for the file; each keeps its own order.
  let lastVideo = output.start();
  let lastSound = lastVideo;

  let startedAt = 0;
  let zero = null; // clock time of the first picture
  let count = 0; // samples since zero
  let base = null; // clock time that belongs to sample 0
  let late = []; // ms, how far the last pieces of sound are behind their place
  let clockGap = null;
  let lastPicture = null;
  let isStopping = false;
  let hasFailed = false;
  let reader = null;

  function fail(err) {
    if (hasFailed) return;
    hasFailed = true;
    console.error("16:9 recording:", err);
    onError(STR.formatRecorder.theRecordingHitAnError(format));
    stop();
  }

  /** Each piece of sound says when it was made, so a busy page does not matter here. */
  function madeAt(data) {
    const time = data.timestamp / 1000;
    clockGap ??= Math.abs(performance.now() - time) < OTHER_CLOCK ? 0 : performance.now() - time;
    return performance.timeOrigin + time + clockGap;
  }

  function addSound(data) {
    const rate = data.sampleRate;
    const at = madeAt(data);
    if (zero === null || at < zero) return data.close(); // before the first picture
    if (base === null) {
      base = zero;
      count = Math.round(((at - zero) / 1000) * rate);
    }
    late.push(at - base - (count / rate) * 1000);
    if (late.length > AVERAGE_OF) late.shift();
    const apart = lateness();
    if (late.length === AVERAGE_OF && apart > MAX_APART) {
      // Sound was lost while the computer was busy: silence keeps the rest in its place.
      const missing = Math.round((apart / 1000) * rate);
      add(new AudioSample({ data: new Float32Array(missing * data.numberOfChannels), format: "f32", numberOfChannels: data.numberOfChannels, sampleRate: rate, timestamp: count / rate }));
      count += missing;
      late = [];
    } else if (late.length === AVERAGE_OF && apart < -MAX_APART) {
      late = late.map((ms) => ms + (data.numberOfFrames / rate) * 1000);
      return data.close(); // too much sound: leave this piece out
    }
    const sample = new AudioSample(data);
    sample.setTimestamp(count / rate);
    count += data.numberOfFrames;
    add(sample);
  }
  const lateness = () => late.reduce((sum, ms) => sum + ms, 0) / late.length;

  function add(sample) {
    lastSound = lastSound.then(() => sound.add(sample)).finally(() => sample.close());
    lastSound.catch(fail);
  }

  async function pumpSound() {
    reader = new MediaStreamTrackProcessor({ track: audioTrack, maxBufferSize: 100 }).readable.getReader();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return;
      addSound(value);
    }
  }

  function addPicture({ data, type, at, duration }, meta) {
    zero ??= at;
    if (late.length === AVERAGE_OF) {
      const step = MAX_SLEW * duration;
      const move = Math.max(-step, Math.min(step, lateness()));
      base += move;
      late = late.map((ms) => ms - move);
    }
    const time = Math.max(0, at - (base ?? zero)) / 1000;
    const packet = new EncodedPacket(new Uint8Array(data), type, time, duration / 1000);
    lastPicture = time;
    lastVideo = lastVideo.then(() => video.add(packet, meta));
    lastVideo.catch(fail);
  }

  async function stop() {
    if (isStopping) return;
    isStopping = true;
    try {
      await source.finish();
      reader?.cancel().catch(() => {});
      await Promise.allSettled([lastVideo, lastSound]);
      if (lastPicture !== null) {
        await output.finalize();
        saveRecording(file.toBlob(), format, startedAt);
      } else await output.cancel();
    } catch (err) {
      fail(err);
    } finally {
      source.stop();
      onStop();
    }
  }

  return {
    frameCount: source.frameCount,
    start(at) {
      startedAt = at;
      pumpSound().catch(fail);
      source.record(addPicture, fail);
    },
    stop,
  };
}
