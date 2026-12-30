/**
 * Mixes everyone's voice and screen-share audio into one track. Voices are already cleaned up
 * on each sender's side, so here only a limiter stops several speakers from distorting.
 * sync() lets people join and leave while recording.
 */
export function createAudioMixer(context) {
  const destination = context.createMediaStreamDestination();
  const limiter = new DynamicsCompressorNode(context, { threshold: -6, knee: 0, ratio: 20, attack: 0.002 });
  limiter.connect(destination);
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
        source.connect(limiter);
        sources.set(track, source);
      }
    },
  };
}
