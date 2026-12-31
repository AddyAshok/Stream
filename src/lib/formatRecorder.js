import { RECORDING } from "../config.js";
import { keepRecording } from "../editor/recordings.js";
import { downloadBlob, fileStamp } from "./utils.js";
import { STR } from "../strings.js";

// H.264 + AAC first: YouTube, Instagram and phones all play it.
const MIME_TYPES = [
  "video/mp4;codecs=avc1.640028,mp4a.40.2",
  "video/mp4;codecs=avc1.42E028,mp4a.40.2",
  "video/mp4",
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
];
const FILE_PREFIX = { "16:9": "meeting-16x9", "9:16": "reel-9x16" };

export const recordingType = () => MIME_TYPES.find((type) => window.MediaRecorder?.isTypeSupported(type));

/** Downloads a finished recording and keeps a copy for the editor after the call. */
export function saveRecording(blob, format, startedAt) {
  const name = `${FILE_PREFIX[format]}-${fileStamp(new Date(startedAt))}.${blob.type.split("/")[1]}`;
  downloadBlob(blob, name);
  keepRecording(blob, name, format);
}

/** One recording. source: { videoTrack, stop } from the tab capture (16:9) or a canvas (9:16). */
export function createFormatRecorder({ format, source, audioTrack, onStop, onError }) {
  const mimeType = recordingType();
  const chunks = [];
  let startedAt = 0;
  let recorder;
  try {
    recorder = new MediaRecorder(new MediaStream([source.videoTrack, audioTrack]), {
      mimeType,
      videoBitsPerSecond: RECORDING.videoBitrate[format],
      audioBitsPerSecond: RECORDING.audioBitrate[format],
    });
  } catch (err) {
    source.stop();
    throw err;
  }
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  recorder.onerror = () => onError(STR.formatRecorder.theRecordingHitAnError(format));
  recorder.onstop = () => {
    source.stop();
    if (chunks.length) saveRecording(new Blob(chunks, { type: mimeType.split(";")[0] }), format, startedAt);
    onStop();
  };

  return {
    frameCount: source.frameCount, // canvas only
    start(at) {
      startedAt = at;
      recorder.start(1000); // a chunk every second, so an error does not lose everything
    },
    stop() {
      if (recorder.state === "inactive") source.stop();
      else recorder.stop();
    },
  };
}
