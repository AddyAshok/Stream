import { useCallback, useEffect, useState } from "react";
import { MEDIA_CONSTRAINTS } from "../config.js";

const ERROR_TEXT = {
  NotAllowedError:
    "Camera/mic ki permission nahi mili. Address bar ke lock icon se Camera aur Microphone allow karo, phir dobara try karo.",
  NotFoundError: "Camera ya mic nahi mila. Device connect karke dobara try karo.",
  NotReadableError:
    "Camera ya mic kisi doosri app ya browser mein chal raha hai. Use band karke dobara try karo.",
};

/** Camera + mic ka stream, aur unke on/off toggles. */
export function useLocalMedia() {
  const [stream, setStream] = useState(null);
  const [error, setError] = useState("");
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);

  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Camera/mic sirf HTTPS ya localhost par chalta hai. Sahi link se kholo.");
      return;
    }
    let cancelled = false;
    let media = null;
    navigator.mediaDevices
      .getUserMedia(MEDIA_CONSTRAINTS)
      .then((result) => {
        media = result;
        if (cancelled) media.getTracks().forEach((t) => t.stop());
        else setStream(media);
      })
      .catch((err) => {
        if (!cancelled) setError(ERROR_TEXT[err.name] || `Camera/mic shuru nahi hua: ${err.message}`);
      });
    return () => {
      cancelled = true;
      media?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function toggleMic() {
    stream.getAudioTracks().forEach((t) => (t.enabled = !micOn));
    setMicOn(!micOn);
  }

  function toggleCam() {
    stream.getVideoTracks().forEach((t) => (t.enabled = !camOn));
    setCamOn(!camOn);
  }

  const stop = useCallback(() => stream?.getTracks().forEach((t) => t.stop()), [stream]);

  return { stream, error, micOn, camOn, toggleMic, toggleCam, stop };
}
