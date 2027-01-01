const sources = new WeakMap();

/** The camera behind a video track that was made from it (blurred background), or the track itself. */
export const cameraOf = (track) => sources.get(track) || track;
export const setCameraOf = (track, camera) => sources.set(track, camera);
