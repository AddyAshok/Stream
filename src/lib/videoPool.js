/** Off-page <video> elements, one per tile, shared by the previews and both recordings. */
export function createVideoPool() {
  const videos = new Map(); // tile id -> <video>

  return {
    videoFor(tile) {
      let video = videos.get(tile.id);
      if (!video) {
        video = document.createElement("video");
        video.muted = true; // audio is mixed separately
        video.playsInline = true;
        videos.set(tile.id, video);
      }
      if (video.srcObject !== tile.stream) {
        video.srcObject = tile.stream;
        video.play().catch(() => {}); // play() is cancelled when the stream changes quickly
      }
      return video;
    },
    /** Lets go of people who left; keep([]) releases everything. */
    keep(ids) {
      for (const [id, video] of videos) {
        if (ids.includes(id)) continue;
        video.srcObject = null;
        videos.delete(id);
      }
    },
  };
}
