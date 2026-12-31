import { useEffect, useRef } from "react";
import { PREVIEW_FPS } from "../config.js";
import { STR } from "../strings.js";

/** Small live copy of one recording format, redrawn at 15 fps while it is on the page. */
export default function PreviewCanvas({ title, format, width, height, draw, placeholders }) {
  const canvasRef = useRef(null);
  const placeholdersRef = useRef(placeholders);
  placeholdersRef.current = placeholders;

  useEffect(() => {
    const ctx = canvasRef.current.getContext("2d", { alpha: false });
    let frameId;
    let lastDraw = 0;
    function loop(now) {
      if (now - lastDraw >= 1000 / PREVIEW_FPS - 4) {
        lastDraw = now;
        draw(ctx, format, placeholdersRef.current);
      }
      frameId = requestAnimationFrame(loop);
    }
    frameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frameId);
  }, [draw, format]);

  return (
    <figure className="preview">
      <figcaption>{title}</figcaption>
      <canvas ref={canvasRef} width={width} height={height} role="img" aria-label={STR.previewCanvas.livePreview(title)} />
    </figure>
  );
}
