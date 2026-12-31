import { FPS, HEIGHT, MOTION_FPS, WIDTH } from "./config.js";
import { drawClass } from "./compose.js";

const CAN_USE_WORKER = Boolean(window.MediaStreamTrackProcessor && window.MediaStreamTrackGenerator);

/** Chrome and Edge: a worker draws, the page only passes frames on. */
function workerStage(look, { onSecond, onStall }) {
  const worker = new Worker(new URL("./compose.worker.js", import.meta.url), { type: "module" });
  worker.postMessage({ look });
  const readers = { screen: null, camera: null };
  const track = new MediaStreamTrackGenerator({ kind: "video" });
  const writer = track.writable.getWriter();
  const sources = { screen: null, camera: null };
  let cameraAt = 0; // when the last camera picture came
  let stalls = 0;

  worker.onmessage = async ({ data: frame }) => {
    if (!(frame instanceof VideoFrame)) {
      checkCamera();
      onSecond(frame.drawn);
      return;
    }
    try {
      await writer.write(frame);
    } catch {
      frame.close(); // the page is being left
    }
    worker.postMessage({ done: true });
  };
  const view = document.createElement("video");
  Object.assign(view, { muted: true, playsInline: true, autoplay: true, srcObject: new MediaStream([track]) });

  async function pump(kind, reader) {
    for (;;) {
      const { value: frame, done } = await reader.read();
      if (done) return;
      if (readers[kind] !== reader) return frame.close();
      if (kind === "camera") {
        cameraAt = performance.now();
        stalls = 0;
      }
      worker.postMessage({ kind, frame }, [frame]);
    }
  }
  function read(kind) {
    readers[kind]?.cancel().catch(() => {});
    readers[kind] = sources[kind] ? new MediaStreamTrackProcessor({ track: sources[kind] }).readable.getReader() : null;
    if (readers[kind]) pump(kind, readers[kind]).catch(() => {});
  }
  function setSource(kind, source) {
    sources[kind] = source;
    worker.postMessage({ kind, frame: null });
    if (kind === "camera") cameraAt = performance.now() + 2000; // cameras need a moment to start
    read(kind);
  }
  /**
   * A camera sends pictures all the time; when none came for a second, it is connected again. The
   * last picture stays meanwhile. A shared screen that does not change sends nothing: that is normal.
   */
  function checkCamera() {
    if (sources.camera?.readyState !== "live" || performance.now() - cameraAt < 1000) return;
    stalls++;
    console.warn("Class recording: the camera sends no pictures, connecting it again. Try", stalls);
    if (stalls === 3) onStall();
    read("camera");
  }
  return {
    view,
    setLook: (next) => worker.postMessage({ look: next }),
    canHide: true,
    setLevel: (level) => worker.postMessage(level),
    setSource,
    startOutput: () => track.clone(),
    close() {
      worker.terminate();
      track.stop();
      view.srcObject = null;
    },
  };
}

/** Other browsers: drawn on the page. The tab must stay in sight. */
function pageStage(firstLook, { onSecond }) {
  const canvas = document.createElement("canvas");
  Object.assign(canvas, { width: WIDTH, height: HEIGHT });
  const ctx = canvas.getContext("2d", { alpha: false });
  const videos = { screen: null, camera: null };
  let look = firstLook;
  let fps = FPS;
  const picture = (video) => video?.videoWidth && { source: video, width: video.videoWidth, height: video.videoHeight };

  // A worker's timer is not slowed down like the page's. It waits for each answer, so ticks never pile up.
  const url = URL.createObjectURL(new Blob([`let isFree = true; onmessage = () => (isFree = true); setInterval(() => { if (isFree) { isFree = false; postMessage(0); } }, ${1000 / MOTION_FPS})`], { type: "text/javascript" }));
  const ticker = new Worker(url);
  let last = 0;
  let second = performance.now();
  let drawn = 0;
  ticker.onmessage = () => {
    const now = performance.now();
    if (videos.screen && now - last >= 1000 / fps - 4) {
      last = now;
      drawClass(ctx, picture(videos.screen), picture(videos.camera), look);
      drawn++;
    }
    if (now - second >= 1000) {
      Object.values(videos).forEach((video) => video?.paused && video.play().catch(() => {}));
      onSecond(drawn);
      second = now;
      drawn = 0;
    }
    ticker.postMessage(0);
  };
  return {
    view: canvas,
    setLook: (next) => (look = next),
    canHide: false,
    setLevel(level) {
      fps = level.fps;
      if (canvas.height !== level.height) Object.assign(canvas, { width: Math.round((level.height * WIDTH) / HEIGHT), height: level.height });
    },
    setSource(kind, track) {
      if (videos[kind]) videos[kind].srcObject = null;
      videos[kind] = null;
      if (!track) return;
      const video = document.createElement("video");
      Object.assign(video, { muted: true, playsInline: true, srcObject: new MediaStream([track]) });
      video.play().catch(() => {});
      videos[kind] = video;
    },
    startOutput: () => canvas.captureStream(fps).getVideoTracks()[0],
    close() {
      ticker.terminate();
      URL.revokeObjectURL(url);
    },
  };
}

/**
 * The picture of the class. view: an element that shows exactly what is recorded.
 * onSecond(drawn): once a second, also in a hidden tab. onStall: the camera does not come back.
 */
export const createStage = (look, events) => (CAN_USE_WORKER ? workerStage : pageStage)(look, events);
