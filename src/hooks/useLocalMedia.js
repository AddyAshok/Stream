import { useEffect, useState } from "react";
import { MEDIA_CONSTRAINTS } from "../config.js";
import { createMicProcessor } from "../lib/micProcessor.js";

const ERROR_TEXT = {
  NotAllowedError:
    "Camera/mic permission was denied. Allow Camera and Microphone from the lock icon in the address bar, then try again.",
  NotFoundError: "No camera or mic found. Connect a device and try again.",
  NotReadableError:
    "The camera or mic is being used by another app or browser. Close it and try again.",
};

/**
 * Camera + mic ka stream. enabled hone par hi permission maangta hai, aur band hone par sab rokta hai.
 * hostMuted: interviewer ne mute kiya ho to mic band rehta hai, chahe user ki apni setting chalu ho.
 */
export function useLocalMedia({ enabled, hostMuted }) {
  const [stream, setStream] = useState(null);
  const [audioTrack, setAudioTrack] = useState(null); // the mic track others hear
  const [error, setError] = useState("");
  const [micWanted, setMicWanted] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const micOn = micWanted && !hostMuted;

  useEffect(() => {
    if (!enabled) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Camera/mic only works on HTTPS or localhost. Open the correct link.");
      return;
    }
    let cancelled = false;
    let media = null;
    let stopProcessor = () => {};
    const stopAll = () => {
      stopProcessor();
      media?.getTracks().forEach((t) => t.stop());
    };
    navigator.mediaDevices
      .getUserMedia(MEDIA_CONSTRAINTS)
      .then((result) => {
        media = result;
        if (cancelled) return stopAll();
        stopProcessor = createMicProcessor(media.getAudioTracks()[0], setAudioTrack);
        setStream(media);
      })
      .catch((err) => {
        if (!cancelled) setError(ERROR_TEXT[err.name] || `Camera/mic did not start: ${err.message}`);
      });
    return () => {
      cancelled = true;
      stopAll();
      setStream(null);
      setAudioTrack(null);
    };
  }, [enabled]);

  useEffect(() => {
    stream?.getAudioTracks().forEach((t) => (t.enabled = micOn));
    if (audioTrack) audioTrack.enabled = micOn;
    stream?.getVideoTracks().forEach((t) => (t.enabled = camOn));
  }, [stream, audioTrack, micOn, camOn]);

  return {
    stream,
    audioTrack,
    error,
    micOn,
    camOn,
    hostMuted,
    toggleMic: () => !hostMuted && setMicWanted((on) => !on),
    toggleCam: () => setCamOn((on) => !on),
  };
}
