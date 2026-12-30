import { useCallback, useRef, useState } from "react";
import { downloadBlob } from "../lib/utils.js";

const MIME_TYPES = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];

/** Remote video + dono ka mixed audio record karke .webm download karta hai. */
export function useRecorder({ localStream, remoteStream, roomId, onChange, onError }) {
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef(null);

  // Local mic aur remote audio ko ek track mein mix karo.
  function mixAudio(context) {
    const output = context.createMediaStreamDestination();
    for (const stream of [localStream, remoteStream]) {
      const tracks = stream.getAudioTracks();
      if (tracks.length) context.createMediaStreamSource(new MediaStream(tracks)).connect(output);
    }
    return output.stream.getAudioTracks();
  }

  function start() {
    const mimeType = MIME_TYPES.find((type) => window.MediaRecorder?.isTypeSupported(type));
    if (!mimeType) return onError("Is browser mein .webm recording nahi chalti. Chrome ya Edge use karo.");

    const context = new AudioContext();
    try {
      const stream = new MediaStream([...remoteStream.getVideoTracks(), ...mixAudio(context)]);
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks = [];
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      recorder.onerror = () => onError("Recording mein error aaya. Jitna record hua wo save ho raha hai.");
      recorder.onstop = () => {
        recorderRef.current = null;
        context.close();
        setRecording(false);
        onChange(false);
        const stamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-");
        if (chunks.length) downloadBlob(new Blob(chunks, { type: "video/webm" }), `interview-${roomId}-${stamp}.webm`);
      };
      recorder.start(1000); // har second chunk, taaki error par bhi data bacha rahe
      recorderRef.current = recorder;
      setRecording(true);
      onChange(true);
    } catch (err) {
      context.close();
      onError(`Recording shuru nahi hui: ${err.message}`);
    }
  }

  const stop = useCallback(() => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }, []);

  return { recording, start, stop };
}
