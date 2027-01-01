/**
 * Changes the face itself on the graphics chip: shape (each at most 20 percent), skin, eyes and teeth, cartoon.
 * All of them work near the face only. Places are in steps of the face, see face.js.
 */
const VERTEX = `#version 300 es
out vec2 at;
void main() {
  at = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  gl_Position = vec4(at.x * 2.0 - 1.0, 1.0 - at.y * 2.0, 0.0, 1.0);
}`;
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 at;
uniform sampler2D video;
uniform sampler2D areas; // r: skin, g: eyes, b: inside of the mouth
uniform sampler2D tiny;  // the picture, very soft
uniform int kind;
uniform float level; // 0 to 1
uniform vec2 size;
uniform vec2 origin;
uniform mat2 toFace;
uniform mat2 toPicture;
uniform vec2 eyeA;
uniform vec2 eyeB;
uniform vec2 nose;
uniform vec2 chin;
uniform vec3 skin; // this person's average color
uniform float unit; // one step in pixels
out vec4 color;
const vec3 LIGHT = vec3(0.299, 0.587, 0.114);

vec2 larger(vec2 p, vec2 eye, float k) {
  float f = 1.0 - smoothstep(0.1, 0.36, length((p - eye) * vec2(1.0, 1.15)));
  return eye + (p - eye) / (1.0 + k * f);
}
vec2 reshape(vec2 p) {
  float k = 0.2 * level;
  // From the chin to between the eyes.
  float middle = mix(0.0, chin.x, clamp(p.y / chin.y, 0.0, 1.2));
  float dx = p.x - middle;
  if (kind == 1) { // slim jaw
    float f = smoothstep(0.35, 1.0, p.y) * (1.0 - smoothstep(chin.y, chin.y + 0.5, p.y)) * (1.0 - smoothstep(0.6, 1.35, abs(dx)));
    p.x = middle + dx * (1.0 + k * f);
  } else if (kind == 2) { // round face
    float f = smoothstep(0.1, 0.75, p.y) * (1.0 - smoothstep(chin.y, chin.y + 0.5, p.y)) * (1.0 - smoothstep(0.6, 1.35, abs(dx)));
    p.x = middle + dx * (1.0 - k * f);
    p.y += k * 0.5 * smoothstep(0.8, chin.y, p.y) * (1.0 - smoothstep(chin.y, chin.y + 0.6, p.y)) * (1.0 - smoothstep(0.2, 0.9, abs(dx)));
  } else if (kind == 3) p = larger(larger(p, eyeA, k), eyeB, k);
  else if (kind == 4) {
    float f = 1.0 - smoothstep(0.35, 1.0, length((p - nose) / vec2(0.42, 0.42)));
    p.x = nose.x + (p.x - nose.x) / (1.0 - k * f);
  }
  return p;
}
/** Soft, but colors that differ much stay out, so edges remain. */
vec3 smoothed(vec2 uv, vec3 own, float reach) {
  vec3 sum = own;
  float all = 1.0;
  for (int i = 0; i < 16; i++) {
    float a = float(i) * 2.39996;
    vec2 off = vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / 16.0) * reach * unit / size;
    vec3 c = texture(video, uv + off).rgb;
    vec3 d = c - own;
    float w = exp(-dot(d, d) * 90.0);
    sum += c * w;
    all += w;
  }
  return sum / all;
}
void main() {
  vec2 uv = at;
  if (kind >= 1 && kind <= 4) uv = (origin + toPicture * reshape(toFace * (at * size - origin))) / size;
  vec3 c = texture(video, uv).rgb;
  vec3 area = texture(areas, uv).rgb;
  area.r = smoothstep(0.5, 1.0, area.r); // ends at the edge of the face, not outside
  if (kind == 5) c = mix(c, smoothed(uv, c, 0.075), area.r * level * 0.95);
  else if (kind == 6) {
    float light = dot(c, LIGHT);
    float pale = 1.0 - smoothstep(0.12, 0.42, max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b)));
    float white = (area.g + area.b) * pale * smoothstep(0.22, 0.5, light) * level;
    c = mix(c, min(vec3(1.0), mix(c, vec3(light), 0.6) * 1.32 + 0.04), white);
  } else if (kind == 7) {
    vec3 near = texture(tiny, uv).rgb;
    c += (skin - near) * area.r * level * 0.75;
  } else if (kind == 8) {
    vec3 s = smoothed(uv, c, 0.1);
    float light = dot(s, LIGHT);
    float flat_ = (floor(light * 6.0) + smoothstep(0.3, 0.7, fract(light * 6.0))) / 6.0;
    vec3 toon = clamp(mix(vec3(light), s, 1.15) * ((flat_ + 0.12) / max(light, 0.05)), 0.0, 1.0);
    c = mix(c, toon, max(area.r, max(area.g, area.b)) * level);
  }
  color = vec4(c, 1.0);
}`;
const KINDS = ["", "jaw", "round", "eyes", "nose", "skin", "bright", "tone", "cartoon"];

/** Returns null where that is not possible. */
export function createFacePainter() {
  const canvas = new OffscreenCanvas(16, 16);
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const place = (name) => gl.getUniformLocation(program, name);
  const at = Object.fromEntries(["kind", "level", "size", "origin", "toFace", "toPicture", "eyeA", "eyeB", "nose", "chin", "skin", "unit"].map((name) => [name, place(name)]));
  ["video", "areas", "tiny"].forEach((name, unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.uniform1i(place(name), unit);
  });
  const fill = (unit, source) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  };
  return {
    setAreas: (areas, tiny) => (fill(1, areas), fill(2, tiny)),
    /** marks: { eyeA, eyeB, nose, chin } in steps of the face. skin: [r, g, b], 0 to 1. */
    draw(frame, width, height, { kind, level, face, marks, skin }) {
      if (gl.isContextLost()) throw new Error("The graphics chip restarted.");
      if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
      gl.viewport(0, 0, width, height);
      fill(0, frame);
      const [a, b, c, d] = [...face.x, ...face.y];
      const det = a * d - b * c || 1;
      gl.uniformMatrix2fv(at.toPicture, false, [a, b, c, d]);
      gl.uniformMatrix2fv(at.toFace, false, [d / det, -b / det, -c / det, a / det]);
      gl.uniform2f(at.origin, ...face.origin);
      gl.uniform2f(at.size, width, height);
      for (const name of ["eyeA", "eyeB", "nose", "chin"]) gl.uniform2f(at[name], ...marks[name]);
      gl.uniform3f(at.skin, ...skin);
      gl.uniform1f(at.unit, face.size);
      gl.uniform1i(at.kind, KINDS.indexOf(kind));
      gl.uniform1f(at.level, level);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return canvas;
    },
  };
}
