import { useEffect, useRef, useSyncExternalStore } from "react";
import { drawEffect } from "./effect.js";
import { drawExtra } from "./extras.js";
import { filterOf } from "./list.js";
import { addDrawer, isFilterPaused, onFilterPause, workingSize } from "./loop.js";
import css from "./filters.module.css";

export const useFilterPaused = () => useSyncExternalStore(onFilterPause, isFilterPaused);

const STILL_SIZE = 1280; // drawn once, so it can be sharp
const DRAWN = ["effect", "extra"];
/** Filters that are drawn over the video. Blur background is already in the video itself. */
export const isDrawn = (id) => DRAWN.some((kind) => filterOf(id)?.[kind]);

/** The visible part of the video in its tile, and the part of the picture that is there. */
function placeOf(video, width, height, isWhole) {
  const scale = (isWhole ? Math.min : Math.max)(width / video.videoWidth, height / video.videoHeight);
  const [w, h] = [Math.min(width, video.videoWidth * scale), Math.min(height, video.videoHeight * scale)];
  const [fromWidth, fromHeight] = [w / scale, h / scale];
  return {
    to: { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h },
    from: { x: (video.videoWidth - fromWidth) / 2, y: (video.videoHeight - fromHeight) / 2, width: fromWidth, height: fromHeight },
  };
}

/** One person's filter, on top of their video. isWhole: the video is not cut off (upright phones). */
export default function FilterView({ id, videoRef, isWhole, isMirrored }) {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const { effect, extra } = filterOf(id);
    const isStill = extra === "still";
    let [width, height] = [0, 0];
    let isInView = true;

    function draw() {
      const video = videoRef.current;
      if (!width || !height || !isInView || !video?.videoWidth || (effect && (video.paused || video.readyState < 2))) return;
      const scale = Math.min(window.devicePixelRatio || 1, (isStill ? STILL_SIZE : workingSize()) / Math.max(width, height));
      const [w, h] = [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
      if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      if (!effect) ctx.clearRect(0, 0, width, height);
      const { to, from } = placeOf(video, width, height, isWhole);
      if (effect) drawEffect(ctx, video, effect, from, to, workingSize());
      else drawExtra(ctx, id, to);
    }

    const resized = new ResizeObserver(([entry]) => {
      ({ width, height } = entry.contentRect);
      if (isStill) draw();
    });
    resized.observe(canvas);
    const seen = new IntersectionObserver(([entry]) => (isInView = entry.isIntersecting));
    seen.observe(canvas);
    const video = videoRef.current;
    if (isStill) video.addEventListener("resize", draw); // a phone was turned
    const stop = isStill ? null : addDrawer(draw);
    return () => {
      stop?.();
      resized.disconnect();
      seen.disconnect();
      video.removeEventListener("resize", draw);
    };
  }, [id, isWhole, videoRef]);
  return <canvas ref={canvasRef} className={`${css.view} ${isMirrored ? css.mirrored : ""}`} data-filter={id} aria-hidden="true" />;
}
