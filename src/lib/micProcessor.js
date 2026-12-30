import { MIC_PROCESSING } from "../config.js";

/** mic -> high-pass filter (removes rumble) -> compressor (evens out loud and quiet voices). */
function createChain(rawTrack) {
  const context = new AudioContext();
  try {
    const source = context.createMediaStreamSource(new MediaStream([rawTrack]));
    const highPass = new BiquadFilterNode(context, { type: "highpass", frequency: MIC_PROCESSING.highPassHz });
    const compressor = new DynamicsCompressorNode(context, MIC_PROCESSING.compressor);
    const destination = new MediaStreamAudioDestinationNode(context, { channelCount: 1 });
    source.connect(highPass).connect(compressor).connect(destination);
    return { context, track: destination.stream.getAudioTracks()[0] };
  } catch (err) {
    context.close();
    throw err;
  }
}

/**
 * Automatic voice clean-up for the outgoing mic, on top of the browser's noise suppression.
 * onTrack gets the track to send.
 *
 * A paused AudioContext is silent. Browsers pause it before the first click and during phone
 * calls, so the plain mic is sent until the chain is running. A chain that was paused is thrown
 * away and rebuilt on the next tap: Chrome can stop sending audio from a resumed one.
 */
export function createMicProcessor(rawTrack, onTrack) {
  let chain = null;
  let stopped = false;

  function discard() {
    const old = chain;
    chain = null;
    old?.track.stop();
    old?.context.close();
  }

  function build() {
    const next = createChain(rawTrack);
    let wasRunning = false;
    const update = () => {
      if (next !== chain) return;
      if (next.context.state === "running") {
        wasRunning = true;
        onTrack(next.track);
      } else if (wasRunning) {
        onTrack(rawTrack);
        discard();
      }
    };
    chain = next;
    next.context.addEventListener("statechange", update);
    update();
  }

  function onGesture() {
    try {
      if (!chain) build();
      else if (chain.context.state !== "running") chain.context.resume().catch(() => {});
    } catch {
      stop(); // not supported here: keep the plain mic, without an error
    }
  }

  function stop() {
    if (stopped) return;
    stopped = true;
    window.removeEventListener("pointerdown", onGesture);
    window.removeEventListener("keydown", onGesture);
    discard();
  }

  onTrack(rawTrack);
  window.addEventListener("pointerdown", onGesture);
  window.addEventListener("keydown", onGesture);
  onGesture();
  return stop;
}
