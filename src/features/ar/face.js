/**
 * The position of a face, from either finder, in pixels of the picture.
 * origin: middle between the eyes. x, y: directions of the face; one step in x is the distance between
 * the outer eye corners, and the same size in y. They become shorter when the face turns or nods.
 * head: middle of the head at the height of the eyes; size: one step that does not shrink. yaw: -1 to 1.
 * points: the mesh as [x, y, x, y, ...], or null.
 */
const MOUTH = 0.75; // from the eyes to the mouth, in steps
const SETTLED = 0.3; // share of a new position while the face is still; fast moves count fully

function build(eyeA, eyeB, mouth, sideA, sideB, nose, points) {
  const origin = [(eyeA[0] + eyeB[0]) / 2, (eyeA[1] + eyeB[1]) / 2];
  const x = [eyeB[0] - eyeA[0], eyeB[1] - eyeA[1]];
  const width = Math.hypot(...x) || 1;
  const along = [x[0] / width, x[1] / width];
  const down = [-along[1], along[0]];
  const on = (p, axis) => (p[0] - origin[0]) * axis[0] + (p[1] - origin[1]) * axis[1];
  const height = Math.max(width * 0.3, on(mouth, down) / MOUTH);
  const middle = (on(sideA, along) + on(sideB, along)) / 2;
  const half = Math.abs(on(sideB, along) - on(sideA, along)) / 2 || 1;
  const yaw = Math.atan(((on(nose, along) - middle) / half) * 0.6);
  const size = Math.max(width, height);
  return { origin, x, y: [down[0] * height, down[1] * height], head: [origin[0] + along[0] * middle, origin[1] + along[1] * middle], size, yaw, points };
}

export function faceFromMesh(landmarks, width, height) {
  const points = new Float32Array(landmarks.length * 2);
  landmarks.forEach((p, i) => points.set([p.x * width, p.y * height], i * 2));
  const at = (i) => [points[i * 2], points[i * 2 + 1]];
  return build(at(33), at(263), at(13), at(234), at(454), at(4), points);
}

/** keypoints: both eyes, nose, mouth, both ears. Here the eyes are their middles, a little closer together. */
export function faceFromBox(keypoints, width, height) {
  const [eyeA, eyeB, nose, mouth, earA, earB] = keypoints.map((k) => [k.x * width, k.y * height]);
  const wider = (a, b) => [a[0] + (a[0] - b[0]) * 0.21, a[1] + (a[1] - b[1]) * 0.21];
  return build(wider(eyeA, eyeB), wider(eyeB, eyeA), mouth, earA, earB, nose, null);
}

/** Less trembling: small differences are followed slowly, real moves at once. */
export function createSteady() {
  let last = null;
  return function steady(face) {
    if (!face || !last || Math.hypot(face.origin[0] - last.origin[0], face.origin[1] - last.origin[1]) > face.size * 2 || Boolean(face.points) !== Boolean(last.points)) return (last = face);
    const mix = (now, old, scale = face.size) => old + (now - old) * Math.min(1, SETTLED + Math.abs(now - old) / (scale * 0.08));
    for (const key of ["origin", "x", "y", "head"]) face[key] = face[key].map((v, i) => mix(v, last[key][i]));
    face.size = mix(face.size, last.size);
    face.yaw = mix(face.yaw, last.yaw, 3);
    for (let i = 0; i < (face.points?.length || 0); i++) face.points[i] = mix(face.points[i], last.points[i]);
    return (last = face);
  };
}

/** A point of the mesh. */
export const pointOf = (face, i) => [face.points[i * 2], face.points[i * 2 + 1]];
