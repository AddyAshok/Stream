import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { setRelief } from "../lib/relief.js";
import { setCameraOf } from "../lib/trackSource.js";

/**
 * My mic and camera, with a video that start() makes from it while there are settings ("" or null: off).
 * Only the video track is another one. Several can follow each other.
 * start({ onPainted, onStop }): see lib/videoEffect.js, plus set(settings), called at the start and on changes.
 * order: see lib/relief.js. onStop("slow" or "failed"): this device cannot do it (any more).
 */
export function useVideoEffect({ media, name, order, settings, start, onStop }) {
  const [track, setTrack] = useState(null);
  const engine = useRef(null);
  const latest = useRef(onStop);
  latest.current = onStop;
  const isOn = Boolean(settings);
  const source = media.camOn && media.camTrack ? media.videoTrack : null;

  useLayoutEffect(() => {
    if (!isOn) return;
    const stop = (reason, details) => {
      console.warn(`${name} off:`, reason, details);
      latest.current(reason);
    };
    const mine = start({ onPainted: () => setTrack(mine.track), onStop: stop });
    engine.current = mine;
    return () => {
      engine.current = null;
      mine.close();
      setTrack(null);
    };
  }, [isOn]);
  useLayoutEffect(() => {
    if (isOn) engine.current.set(settings);
  }, [isOn, JSON.stringify(settings)]);
  useLayoutEffect(() => {
    if (!isOn) return;
    engine.current.setSource(source);
    // Turned on with a background already chosen: the clear room is never sent, not even at the start.
    if (!source) setTrack(engine.current.track);
  }, [isOn, source]);
  // So the quality settings of the call still go to the real camera.
  useLayoutEffect(() => {
    if (track && media.camTrack) setCameraOf(track, media.camTrack);
  }, [track, media.camTrack]);

  const isRunning = isOn && Boolean(source);
  useEffect(() => {
    if (!isRunning) return;
    setRelief(order, () => {
      console.warn(`${name} off: this device is too busy for the call`);
      latest.current("slow");
    });
    return () => setRelief(order, null);
  }, [isRunning]);

  const isUsed = Boolean(track && media.camTrack && media.stream);
  const stream = useMemo(() => (isUsed ? new MediaStream([...media.stream.getAudioTracks(), track]) : null), [isUsed, track, media.stream]);
  return stream ? { ...media, stream, videoTrack: track } : media;
}
