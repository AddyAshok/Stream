import { RECORDING } from "../config.js";

/** Kam frequency ka shor (pankha, hum) kaato aur awaaz ka level barabar karo. */
function createNoiseFilter(context, destination) {
  const highPass = new BiquadFilterNode(context, { type: "highpass", frequency: 100 });
  const compressor = new DynamicsCompressorNode(context, { threshold: -24, ratio: 3 });
  highPass.connect(compressor).connect(destination);
  return highPass;
}

/** Sabka audio ek track mein mix karta hai. sync() se log beech mein aa-ja sakte hain. */
export function createAudioMixer(context) {
  const destination = context.createMediaStreamDestination();
  const input = RECORDING.noiseFilter ? createNoiseFilter(context, destination) : destination;
  const sources = new Map(); // audio track -> source node

  return {
    track: destination.stream.getAudioTracks()[0],
    sync(tracks) {
      for (const [track, source] of sources) {
        if (tracks.includes(track)) continue;
        source.disconnect();
        sources.delete(track);
      }
      for (const track of tracks) {
        if (sources.has(track)) continue;
        const source = context.createMediaStreamSource(new MediaStream([track]));
        source.connect(input);
        sources.set(track, source);
      }
    },
  };
}
