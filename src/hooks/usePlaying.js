import { useEffect } from "react";

/**
 * Shows stream in a <video> and keeps it playing. autoPlay alone is not enough: a browser that
 * refuses a video with sound leaves it paused for good, even after it is muted.
 */
export function usePlaying(videoRef, { stream, isMuted, isShown = true }) {
  // srcObject is not a React prop, so set it through the ref.
  useEffect(() => {
    if (isShown && videoRef.current.srcObject !== stream) videoRef.current.srcObject = stream;
  }, [videoRef, stream, isShown]);

  useEffect(() => {
    const video = videoRef.current;
    if (!stream || !isShown) return;
    let isGone = false;

    async function play() {
      if (isGone || !video.isConnected) return;
      try {
        await video.play();
      } catch (err) {
        if (isGone || err.name !== "NotAllowedError" || video.muted) return;
        video.muted = true; // the picture first; the sound comes with the next tap
        video.play().catch(() => {});
      }
    }
    function onTap() {
      if (video.muted === isMuted && !video.paused) return;
      video.muted = isMuted;
      play();
    }
    video.muted = isMuted;
    play();
    const onPause = () => setTimeout(play, 200); // never paused on purpose
    const onVisible = () => !document.hidden && video.paused && play();
    video.addEventListener("pause", onPause);
    stream.addEventListener("addtrack", play);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pointerup", onTap);
    window.addEventListener("keydown", onTap);
    return () => {
      isGone = true;
      video.removeEventListener("pause", onPause);
      stream.removeEventListener("addtrack", play);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pointerup", onTap);
      window.removeEventListener("keydown", onTap);
    };
  }, [videoRef, stream, isMuted, isShown]);
}
