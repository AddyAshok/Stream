import { useEffect, useRef } from "react";

/** Ek video. children = video ke upar dikhne wala placeholder. */
export default function VideoTile({ stream, label, className = "", muted = false, mirrored = false, children }) {
  const videoRef = useRef(null);

  // srcObject React prop nahi hai, isliye ref se set karte hain.
  useEffect(() => {
    videoRef.current.srcObject = stream;
  }, [stream]);

  return (
    <div className={`tile ${className}`}>
      <video
        ref={videoRef}
        className={mirrored ? "mirrored" : ""}
        aria-label={`${label} ka video`}
        autoPlay
        playsInline
        muted={muted}
      />
      {children && <div className="tile-placeholder">{children}</div>}
      <span className="tile-label">{label}</span>
    </div>
  );
}
