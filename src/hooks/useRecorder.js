import { useCallback, useRef, useState } from "react";
import { RECORDING } from "../config.js";
import { mixAudio } from "../lib/audioMix.js";
import { createMeetingCanvas } from "../lib/meetingCanvas.js";
import { pickRecordingSize } from "../lib/pickRecordingSize.js";
import { downloadBlob, fileStamp } from "../lib/utils.js";

const MIME_TYPES = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];

/**
 * Poori meeting (dono tiles + dono ka audio) record karke .webm download karta hai.
 * tiles: screen par dikhne wale participants; audioStreams: [local mic, remote].
 */
export function useRecorder({ tiles, audioStreams, isLive, onChange, onError }) {
  const [recording, setRecording] = useState(false);
  const [starting, setStarting] = useState(false);
  const recorderRef = useRef(null);
  const tilesRef = useRef(tiles);
  tilesRef.current = tiles;
  const liveRef = useRef(isLive);
  liveRef.current = isLive;

  async function start() {
    const mimeType = MIME_TYPES.find((type) => window.MediaRecorder?.isTypeSupported(type));
    if (!mimeType) return onError("Is browser mein .webm recording nahi chalti. Chrome ya Edge use karo.");

    setStarting(true);
    const context = new AudioContext();
    let view = null;
    const cleanup = () => {
      view?.stop();
      context.close();
    };
    try {
      const size = await pickRecordingSize();
      if (!liveRef.current) return cleanup(); // speed test ke beech call khatam ho gayi
      view = createMeetingCanvas(() => tilesRef.current, size);
      const recorder = new MediaRecorder(new MediaStream([view.videoTrack, mixAudio(context, audioStreams)]), {
        mimeType,
        videoBitsPerSecond: RECORDING.videoBitrate,
        audioBitsPerSecond: RECORDING.audioBitrate,
      });
      const chunks = [];
      const filename = `interview-${fileStamp()}.webm`;
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      recorder.onerror = () => onError("Recording mein error aaya. Jitna record hua wo save ho raha hai.");
      recorder.onstop = () => {
        recorderRef.current = null;
        cleanup();
        setRecording(false);
        onChange(false);
        if (chunks.length) downloadBlob(new Blob(chunks, { type: "video/webm" }), filename);
      };
      recorder.start(1000); // har second chunk, taaki error par bhi data bacha rahe
      recorderRef.current = recorder;
      setRecording(true);
      onChange(true);
    } catch (err) {
      cleanup();
      onError(`Recording shuru nahi hui: ${err.message}`);
    } finally {
      setStarting(false);
    }
  }

  const stop = useCallback(() => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }, []);

  return { recording, starting, start, stop };
}
