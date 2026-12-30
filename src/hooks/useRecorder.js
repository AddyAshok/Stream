import { useCallback, useEffect, useRef, useState } from "react";
import { RECORDING } from "../config.js";
import { createAudioMixer } from "../lib/audioMix.js";
import { createMeetingCanvas } from "../lib/meetingCanvas.js";
import { pickRecordingSize } from "../lib/pickRecordingSize.js";
import { downloadBlob, fileStamp } from "../lib/utils.js";

const MIME_TYPES = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];

/**
 * Records the whole meeting layout and everyone's audio, then downloads a .webm file.
 * tiles + mainId: what to draw; audioTracks: what to hear; quality: see pickRecordingSize.
 */
export function useRecorder({ tiles, mainId, quality, audioTracks, isLive, onChange, onError }) {
  const [recording, setRecording] = useState(false);
  const [starting, setStarting] = useState(false);
  const recorderRef = useRef(null);
  const viewRef = useRef(null);
  viewRef.current = { tiles, mainId };
  const audioRef = useRef(audioTracks);
  audioRef.current = audioTracks;
  const mixerRef = useRef(null);
  const liveRef = useRef(isLive);
  liveRef.current = isLive;

  // Koi aaye, jaye ya interviewer mute kare to mix update karo.
  useEffect(() => mixerRef.current?.sync(audioRef.current));

  async function start() {
    const mimeType = MIME_TYPES.find((type) => window.MediaRecorder?.isTypeSupported(type));
    if (!mimeType) return onError("This browser does not support .webm recording. Use Chrome or Edge.");

    setStarting(true);
    const context = new AudioContext();
    let view = null;
    const cleanup = () => {
      mixerRef.current = null;
      view?.stop();
      context.close();
    };
    try {
      const size = await pickRecordingSize(quality);
      if (!liveRef.current) return cleanup(); // speed test ke beech call khatam ho gayi
      view = createMeetingCanvas(() => viewRef.current, size);
      mixerRef.current = createAudioMixer(context);
      mixerRef.current.sync(audioRef.current);
      const recorder = new MediaRecorder(new MediaStream([view.videoTrack, mixerRef.current.track]), {
        mimeType,
        videoBitsPerSecond: RECORDING.videoBitrate,
        audioBitsPerSecond: RECORDING.audioBitrate,
      });
      const chunks = [];
      const filename = `interview-${fileStamp()}.webm`;
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      recorder.onerror = () => onError("The recording hit an error. Saving what was recorded so far.");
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
      onError(`Recording did not start: ${err.message}`);
    } finally {
      setStarting(false);
    }
  }

  const stop = useCallback(() => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }, []);

  return { recording, starting, start, stop };
}
