/** The picture filters as one pass on the graphics chip. The 16:9 recording uses the same GLSL (lib/wideStageGl.js). */
export const EFFECT_GLSL = `
vec3 applyEffect(sampler2D image, vec2 at, vec2 texel, int effect, float time) {
  vec3 c = texture(image, at).rgb;
  const vec3 LIGHT = vec3(0.299, 0.587, 0.114);
  if (effect == 3) return vec3(clamp((dot(c, LIGHT) - 0.5) * 1.12 + 0.5, 0.0, 1.0));
  if (effect == 2) {
    vec3 warm = mix(vec3(dot(c, LIGHT)), c, 0.55) * vec3(1.1, 0.98, 0.78) + vec3(0.05, 0.025, 0.0);
    vec2 cell = floor(at / texel);
    vec3 seed = fract(vec3(cell.xyx + mod(floor(time * 12.0), 50.0) * 17.0) * 0.1031);
    seed += dot(seed, seed.yzx + 33.33);
    float grain = fract((seed.x + seed.y) * seed.z) - 0.5;
    vec2 off = at - 0.5;
    return clamp((warm + grain * 0.07) * (1.0 - dot(off, off) * 0.5), 0.0, 1.0);
  }
  vec3 l = texture(image, at - vec2(texel.x, 0.0)).rgb;
  vec3 r = texture(image, at + vec2(texel.x, 0.0)).rgb;
  vec3 u = texture(image, at - vec2(0.0, texel.y)).rgb;
  vec3 d = texture(image, at + vec2(0.0, texel.y)).rgb;
  float edge = length(vec2(dot(r - l, LIGHT), dot(d - u, LIGHT)));
  if (effect == 4) {
    vec3 tone = 0.5 + 0.5 * cos(6.2831853 * (at.x * 0.6 + at.y * 0.5 + vec3(0.9, 0.55, 0.2)));
    return clamp(c * 0.1 + tone * smoothstep(0.035, 0.22, edge) * 1.5, 0.0, 1.0);
  }
  vec3 soft = (c * 2.0 + l + r + u + d) / 6.0;
  soft = mix(vec3(dot(soft, LIGHT)), soft, 1.35);
  vec3 flatColor = floor(soft * 6.0 + 0.5) / 6.0;
  return clamp(mix(flatColor, soft, 0.25) * (1.0 - 0.85 * smoothstep(0.09, 0.26, edge)), 0.0, 1.0);
}`;

/** One step for edges and grain: the same look whatever the size of the video. */
export function stepOf(width, height) {
  const scale = Math.max(width, height) / 640;
  return [scale / width, scale / height];
}

const VERTEX = `#version 300 es
uniform vec4 crop;
out vec2 at;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  at = crop.xy + corner * crop.zw;
  gl_Position = vec4(corner.x * 2.0 - 1.0, 1.0 - corner.y * 2.0, 0.0, 1.0);
}`;
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 at;
uniform sampler2D image;
uniform vec2 texel;
uniform int effect;
uniform float time;
out vec4 color;
${EFFECT_GLSL}
void main() { color = vec4(applyEffect(image, at, texel, effect, time), 1.0); }`;

function createPainter() {
  const canvas = typeof document === "undefined" ? new OffscreenCanvas(16, 16) : document.createElement("canvas");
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
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn("Filters that change the picture are off:", gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);
  const u = Object.fromEntries(["crop", "texel", "effect", "time"].map((name) => [name, gl.getUniformLocation(program, name)]));
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  return { canvas, gl, u };
}

let shared; // one canvas for every tile, in this page or worker
function getPainter() {
  if (shared === undefined || shared?.gl.isContextLost()) shared = createPainter();
  return shared;
}
export const canUseEffects = () => Boolean(getPainter());

/**
 * Draws the part "from" of a video or picture with an effect into the box "to" of a 2D canvas.
 * max: longest side while working; smaller is faster. false: this device cannot do it.
 */
export function drawEffect(ctx, source, effect, from, to, max) {
  const painter = getPainter();
  if (!painter) return false;
  const { canvas, gl, u } = painter;
  const scale = Math.min(ctx.getTransform().a, max / Math.max(to.width, to.height));
  const width = Math.max(2, Math.round(to.width * scale));
  const height = Math.max(2, Math.round(to.height * scale));
  // It only grows, so tiles of different sizes do not make a new one each time.
  if (canvas.width < width) canvas.width = width;
  if (canvas.height < height) canvas.height = height;
  const sourceWidth = source.videoWidth || source.width;
  const sourceHeight = source.videoHeight || source.height;
  gl.viewport(0, canvas.height - height, width, height);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.uniform4f(u.crop, from.x / sourceWidth, from.y / sourceHeight, from.width / sourceWidth, from.height / sourceHeight);
  gl.uniform2f(u.texel, ...stepOf(sourceWidth, sourceHeight));
  gl.uniform1i(u.effect, effect);
  gl.uniform1f(u.time, (performance.now() / 1000) % 1000);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  ctx.drawImage(canvas, 0, 0, width, height, to.x, to.y, to.width, to.height);
  return true;
}
