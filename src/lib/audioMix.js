import { RECORDING } from "../config.js";

/** Recording ke liye: kam frequency ka shor (pankha, hum) kaato aur awaaz ka level barabar karo. */
function createNoiseFilter(context) {
  const highPass = new BiquadFilterNode(context, { type: "highpass", frequency: 100 });
  const compressor = new DynamicsCompressorNode(context, { threshold: -24, ratio: 3 });
  highPass.connect(compressor);
  return { input: highPass, output: compressor };
}

/** Saare streams ka audio ek track mein mix karta hai. */
export function mixAudio(context, streams) {
  const destination = context.createMediaStreamDestination();
  let input = destination;
  if (RECORDING.noiseFilter) {
    const filter = createNoiseFilter(context);
    filter.output.connect(destination);
    input = filter.input;
  }
  for (const stream of streams) {
    const tracks = stream.getAudioTracks();
    if (tracks.length) context.createMediaStreamSource(new MediaStream(tracks)).connect(input);
  }
  return destination.stream.getAudioTracks()[0];
}
