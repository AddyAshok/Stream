import { useCallback, useRef, useState } from "react";

/** Screen share: call ka video track badalta hai, band hone par camera wapas lagata hai. */
export function useScreenShare({ cameraStream, replaceVideoTrack, isEnded, onError }) {
  const [screenStream, setScreenStream] = useState(null);
  const trackRef = useRef(null);
  const endedRef = useRef(false);
  endedRef.current = isEnded;

  const stop = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    trackRef.current = null;
    track.stop();
    setScreenStream(null);
    replaceVideoTrack(cameraStream?.getVideoTracks()[0], false);
  }, [cameraStream, replaceVideoTrack]);

  async function start() {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      onError("This browser does not support screen sharing. Use a desktop browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const [track] = stream.getVideoTracks();
      // Picker khula tha tab tak call khatam ho gayi, ya share pehle se chalu hai.
      if (endedRef.current || trackRef.current) return track.stop();
      trackRef.current = track;
      track.addEventListener("ended", stop); // browser ka "Stop sharing" button
      setScreenStream(stream);
      await replaceVideoTrack(track, true);
    } catch (err) {
      stop();
      // NotAllowedError = user ne picker cancel kiya, ye error nahi hai.
      if (err.name !== "NotAllowedError") onError(`Screen sharing did not start: ${err.message}`);
    }
  }

  /** Nayi call ke liye bhejne wala stream: mic + (screen ya camera). */
  function getOutgoingStream() {
    const video = trackRef.current || cameraStream.getVideoTracks()[0];
    return new MediaStream([...cameraStream.getAudioTracks(), video]);
  }

  return { screenStream, start, stop, getOutgoingStream };
}
