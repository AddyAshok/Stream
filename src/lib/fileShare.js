import { STR } from "../strings.js";

/**
 * Shares photos or a video as the "screen", for phones whose browser cannot capture the screen.
 * Everything is drawn on one canvas, and the canvas is sent like any shared screen.
 */
const PHOTO_FPS = 5; // a still picture is redrawn too, so people who join later get it
const VIDEO_FPS = 24;

function opened(element, event, url, name) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(STR.fileShare.tookTooLongToOpen(name))), 20000);
    element.addEventListener(event, () => { clearTimeout(timer); resolve(element); }, { once: true });
    element.addEventListener("error", () => { clearTimeout(timer); reject(new Error(STR.fileShare.couldNotBeOpenedOn(name))); }, { once: true });
    element.src = url;
  });
}

/** files: any number of images, or one video. Returns { stream, canvas, count, isVideo, show, toggle, close }. */
export async function createFileShare(files, { onPlaying }) {
  const isVideo = files[0].type.startsWith("video/");
  const urls = [];
  const urlOf = (file) => {
    urls.push(URL.createObjectURL(file));
    return urls.at(-1);
  };
  let context = null;
  let timer = 0;
  let video = null;
  const close = () => {
    clearInterval(timer);
    video?.pause();
    video?.removeAttribute("src");
    context?.close();
    context = null;
    urls.forEach((url) => URL.revokeObjectURL(url));
  };

  try {
    let pictures = [];
    if (isVideo) {
      video = document.createElement("video");
      Object.assign(video, { playsInline: true, preload: "auto" });
      await opened(video, "loadeddata", urlOf(files[0]), files[0].name);
      if (!video.videoWidth) throw new Error(STR.fileShare.hasNoPictureThisPhone(files[0].name));
      ["play", "pause", "ended"].forEach((event) => video.addEventListener(event, () => onPlaying(!video.paused)));
    } else {
      pictures = await Promise.all(files.map((file) => opened(new Image(), "load", urlOf(file), file.name)));
    }

    const [long, short] = isVideo ? [1280, 720] : [1920, 1080]; // photos are larger, so text stays readable
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    let index = 0;
    const draw = () => {
      const source = video || pictures[index];
      const [w, h] = [source.videoWidth || source.naturalWidth, source.videoHeight || source.naturalHeight];
      // Upright or wide, like the photo itself, so a wide photo after a tall one is not tiny.
      const [width, height] = h > w ? [short, long] : [long, short];
      if (canvas.width !== width) Object.assign(canvas, { width, height });
      const scale = Math.min(canvas.width / w, canvas.height / h);
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(source, (canvas.width - w * scale) / 2, (canvas.height - h * scale) / 2, w * scale, h * scale);
    };
    const fps = isVideo ? VIDEO_FPS : PHOTO_FPS;
    draw();
    timer = setInterval(draw, 1000 / fps);
    const stream = canvas.captureStream(fps);
    stream.getVideoTracks()[0].contentHint = isVideo ? "motion" : "detail";

    if (video) {
      // The video's sound goes to the others and to this phone's speaker.
      context = new AudioContext();
      const sound = context.createMediaElementSource(video);
      const out = context.createMediaStreamDestination();
      sound.connect(out);
      sound.connect(context.destination);
      stream.addTrack(out.stream.getAudioTracks()[0]);
    }

    return {
      stream, canvas, isVideo, count: files.length,
      show(next) {
        index = next;
        draw();
      },
      toggle() {
        if (!video.paused) return video.pause();
        context.resume();
        video.play().catch(() => onPlaying(false)); // the Play button stays, so it can be pressed again
      },
      close,
    };
  } catch (err) {
    close();
    throw err;
  }
}
