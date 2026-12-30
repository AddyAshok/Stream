import { RECORDING } from "../config.js";
import { createMeetingCanvas } from "./meetingCanvas.js";
import { downloadBlob, fileStamp } from "./utils.js";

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

/** One recording: its own canvas and MediaRecorder, with the shared audio track. */
export function createFormatRecorder({ format, scale, draw, audioTrack, onStop, onError }) {
  const mimeType = recordingType();
  const view = createMeetingCanvas(format, scale, draw);
  const chunks = [];
  let startedAt = 0;
  let recorder;
  try {
    recorder = new MediaRecorder(new MediaStream([view.videoTrack, audioTrack]), {
      mimeType,
      videoBitsPerSecond: RECORDING.videoBitrate[format],
      audioBitsPerSecond: RECORDING.audioBitrate,
    });
  } catch (err) {
    view.stop();
    throw err;
  }
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  recorder.onerror = () => onError(`The ${format} recording hit an error. Saving what was recorded so far.`);
  recorder.onstop = () => {
    view.stop();
    const type = mimeType.split(";")[0];
    const name = `${FILE_PREFIX[format]}-${fileStamp(new Date(startedAt))}.${type.split("/")[1]}`;
    if (chunks.length) downloadBlob(new Blob(chunks, { type }), name);
    onStop();
  };

  return {
    frameCount: view.frameCount,
    start(at) {
      startedAt = at;
      recorder.start(1000); // a chunk every second, so an error does not lose everything
    },
    stop() {
      if (recorder.state === "inactive") view.stop();
      else recorder.stop();
    },
  };
}
