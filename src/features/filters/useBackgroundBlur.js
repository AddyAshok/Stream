import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { isBlurReady, prepareBlur, startBlur } from "./blurBackground.js";

/**
 * My mic and camera, with a soft background while isOn. onStop: this computer cannot do it (any more).
 * The mic, the connection and the quality settings stay as they are; only the video track is another one.
 */
export function useBackgroundBlur({ media, isOn, onStop }) {
  const [track, setTrack] = useState(null);
  const latest = useRef(onStop);
  latest.current = onStop;
  const camera = media.camTrack;

  useLayoutEffect(() => {
    if (!isOn || !camera) return;
    let blur = null;
    let isGone = false;
    const begin = () => {
      if (isGone) return;
      blur = startBlur(camera, () => latest.current());
      setTrack(blur.track);
    };
    // Loaded before: at once, so the clear background is not seen after changing the camera.
    if (isBlurReady()) begin();
    else
      prepareBlur().then(begin).catch((err) => {
        console.warn("Background blur could not start:", err);
        if (!isGone) latest.current();
      });
    return () => {
      isGone = true;
      blur?.stop();
      setTrack(null);
    };
  }, [isOn, camera]);

  const stream = useMemo(() => (track && media.stream ? new MediaStream([...media.stream.getAudioTracks(), track]) : null), [track, media.stream]);
  return stream ? { ...media, stream, videoTrack: track } : media;
}
