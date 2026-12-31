import { useCallback, useRef, useState } from "react";
import { SCREEN_CONSTRAINTS } from "../config.js";
import { createFileShare } from "../lib/fileShare.js";
import { STR } from "../strings.js";

/** Picks a screen, window or tab to share (with audio when offered), or photos and videos on phones. Sending happens in screenLinks.js. */
export function useScreenShare({ canShare, onError }) {
  const [screenStream, setScreenStream] = useState(null);
  const [fileShare, setFileShare] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const streamRef = useRef(null);
  const fileRef = useRef(null);
  const canShareRef = useRef(canShare);
  canShareRef.current = canShare;

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    fileRef.current?.close();
    fileRef.current = null;
    setFileShare(null);
    setIsPlaying(false);
    setScreenStream(null);
  }, []);

  async function start() {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia(SCREEN_CONSTRAINTS);
      // The meeting may have ended, or someone else may have started, while the picker was open.
      if (!canShareRef.current || streamRef.current) return stream.getTracks().forEach((t) => t.stop());
      const [video] = stream.getVideoTracks();
      video.contentHint = "detail"; // keep text sharp
      video.addEventListener("ended", stop); // the browser's own "Stop sharing" button
      streamRef.current = stream;
      setScreenStream(stream);
    } catch (err) {
      // NotAllowedError means the user closed the picker, which is not an error.
      if (err.name !== "NotAllowedError") onError(STR.useScreenShare.screenSharingDidNotStart(err.message));
    }
  }

  /** Phones: photos, or one video. */
  async function startFiles(files) {
    try {
      const isKnown = files.every((f) => /^(image|video)\//.test(f.type));
      if (!isKnown) throw new Error(STR.useScreenShare.choosePhotosOrAVideo);
      const share = await createFileShare(files, { onPlaying: setIsPlaying });
      if (!canShareRef.current || streamRef.current) {
        share.stream.getTracks().forEach((t) => t.stop());
        return share.close();
      }
      fileRef.current = share;
      streamRef.current = share.stream;
      setFileShare(share);
      setScreenStream(share.stream);
    } catch (err) {
      onError(STR.useScreenShare.sharingDidNotStart(err.message));
    }
  }

  return { screenStream, fileShare, isPlaying, start, startFiles, stop };
}
