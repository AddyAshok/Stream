import { useCallback, useRef, useState } from "react";
import { SCREEN_CONSTRAINTS } from "../config.js";

/** Picks a screen, window or tab to share (with audio when offered). Sending happens in screenLinks.js. */
export function useScreenShare({ canShare, onError }) {
  const [screenStream, setScreenStream] = useState(null);
  const streamRef = useRef(null);
  const canShareRef = useRef(canShare);
  canShareRef.current = canShare;

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setScreenStream(null);
  }, []);

  async function start() {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      onError("This browser does not support screen sharing. Use a desktop browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia(SCREEN_CONSTRAINTS);
      // The meeting may have ended, or someone else may have started, while the picker was open.
      if (!canShareRef.current || streamRef.current) return stream.getTracks().forEach((t) => t.stop());
      const [video] = stream.getVideoTracks();
      video.contentHint = "detail"; // keep text sharp
      video.addEventListener("ended", stop); // the browser's own "Stop sharing" button
      streamRef.current = stream;
      setScreenStream(stream);
    } catch (err) {
      // NotAllowedError means the user closed the picker, which is not an error.
      if (err.name !== "NotAllowedError") onError(`Screen sharing did not start: ${err.message}`);
    }
  }

  return { screenStream, start, stop };
}
