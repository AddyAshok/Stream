import { useEffect, useRef } from "react";
import { drawSoftFill } from "../lib/canvasTiles.js";

/**
 * Soft background beside an upright phone video. A 32x18 copy, refreshed a few times per
 * second and stretched by CSS, looks blurred and costs far less than a live blur filter.
 */
export default function TileFill({ videoRef }) {
  const canvasRef = useRef(null);
  useEffect(() => {
    const draw = () => videoRef.current?.videoWidth && drawSoftFill(canvasRef.current, videoRef.current);
    draw();
    const id = setInterval(draw, 250);
    return () => clearInterval(id);
  }, [videoRef]);
  return <canvas ref={canvasRef} className="tile-fill" width="32" height="18" aria-hidden="true" />;
}
