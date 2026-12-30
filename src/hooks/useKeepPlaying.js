import { useEffect } from "react";

/** While recording, restarts any video in the room that got paused or lost its picture. */
export function useKeepPlaying(roomRef, isRecording) {
  useEffect(() => {
    if (!isRecording) return;
    const troubled = new WeakSet(); // videos whose track was muted or ended at the last check

    function check() {
      for (const video of roomRef.current.querySelectorAll("video")) {
        const stream = video.srcObject;
        const track = stream?.getVideoTracks()[0];
        if (!track) continue;
        const isBad = track.muted || track.readyState === "ended";
        // Re-attach when the picture is back: doing it earlier would only show black.
        if (!isBad && troubled.delete(video)) {
          video.srcObject = null;
          video.srcObject = stream;
        }
        if (isBad) troubled.add(video);
        if (video.paused) video.play().catch(() => {});
      }
    }
    check();
    const id = setInterval(check, 1000);
    return () => clearInterval(id);
  }, [roomRef, isRecording]);
}
