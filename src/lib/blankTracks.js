/**
 * Silence and a black picture, sent while the mic or camera is off or not allowed. Every call then
 * always carries both, so a real track can replace them later without connecting again.
 */
export function createBlankTracks() {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 180;
  const ctx = canvas.getContext("2d");
  const paint = () => ctx.fillRect(0, 0, canvas.width, canvas.height);
  paint();
  const video = canvas.captureStream(1).getVideoTracks()[0];
  const timer = setInterval(paint, 1000); // a still canvas sends nothing, and some players wait for a picture
  const context = new AudioContext();
  const audio = context.createMediaStreamDestination().stream.getAudioTracks()[0];
  return {
    audio,
    video,
    stop() {
      clearInterval(timer);
      video.stop();
      audio.stop();
      context.close();
    },
  };
}
