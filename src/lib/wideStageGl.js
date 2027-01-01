import { EFFECT_GLSL, stepOf } from "../features/filters/effect.js";
import { drawExtra } from "../features/filters/extras.js";
import { coversSides, filterOf } from "../features/filters/list.js";
import { drawLayout } from "./drawLayout.js";
import { RING, turnOf } from "./canvasFrame.js";
import { FORMATS } from "./recordLayout.js";
import { tileTheme } from "./tileThemes.js";

const [WIDTH, HEIGHT] = FORMATS["16:9"];
const MAX_COLORS = 16;
const EXTRA_SIZE = 640; // longest side of moving shapes; enlarged by the graphics chip

const VERTEX = `#version 300 es
uniform vec4 rect; // x, y, w, h in 1920x1080
uniform vec4 crop; // the same of the picture, 0 to 1
out vec2 at;
out vec2 place;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  at = crop.xy + corner * crop.zw;
  place = (corner - 0.5) * rect.zw;
  vec2 p = (rect.xy + corner * rect.zw) / vec2(${WIDTH}.0, ${HEIGHT}.0);
  gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 at;
in vec2 place;
uniform sampler2D image;
uniform vec4 rect;
uniform float ring;   // width of the turning line; 0 draws the picture
uniform float corner;
uniform float angle;
uniform int count;
uniform vec3 colors[${MAX_COLORS}];
uniform int effect;   // 0: none; see features/filters
uniform vec2 texel;
uniform float time;
out vec4 color;
${EFFECT_GLSL}
void main() {
  if (ring == 0.0 && effect > 0) {
    color = vec4(applyEffect(image, at, texel, effect, time), 1.0);
    return;
  }
  if (ring == 0.0) {
    color = texture(image, at, -0.5);
    return;
  }
  vec2 q = abs(place) - rect.zw / 2.0 + corner;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - corner; // below 0 inside
  float turn = fract((atan(place.y, place.x) - angle) / 6.2831853) * float(count - 1);
  int i = min(int(turn), count - 2);
  float cover = clamp(0.5 - d, 0.0, 1.0) * clamp(0.5 + d + ring, 0.0, 1.0);
  color = vec4(mix(colors[i], colors[i + 1], turn - float(i)) * cover, cover);
}`;

const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/**
 * Draws the 16:9 recording on the graphics chip. Every new picture of a person is copied there once.
 * All the rest (background, borders, names, badge) comes from drawLayout as one picture with holes
 * for the videos, painted again only when something in it changes.
 * Returns null when the browser cannot do this.
 */
export function createWideGlPainter() {
  const canvas = new OffscreenCanvas(WIDTH, HEIGHT);
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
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
    console.warn("The 16:9 recording draws without WebGL:", gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);
  const u = Object.fromEntries(["rect", "crop", "ring", "corner", "angle", "count", "colors", "effect", "texel", "time"].map((name) => [name, gl.getUniformLocation(program, name)]));
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); // colors come multiplied by their alpha
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.viewport(0, 0, WIDTH, HEIGHT);
  gl.clearColor(0, 0, 0, 1);

  const cover = new OffscreenCanvas(WIDTH, HEIGHT);
  const ctx = cover.getContext("2d");
  const small = new OffscreenCanvas(1, 1); // blurred copies
  const extras = new Map(); // tile id -> canvas with the shapes of a filter
  const textures = new Map(); // name -> { texture, current }
  let coverKey = "";
  let holes = []; // where the videos go: { id, from, to, blur }
  let rings = [];

  function use(name, current, source, hasSizes) {
    let entry = textures.get(name);
    if (!entry) textures.set(name, (entry = { texture: gl.createTexture(), current: null }));
    gl.bindTexture(gl.TEXTURE_2D, entry.texture);
    if (entry.current !== current) {
      entry.current = current;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source());
      if (hasSizes) gl.generateMipmap(gl.TEXTURE_2D);
    }
    // Smaller copies only for clear shrinking; close to full size they would only soften the picture.
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, hasSizes ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  }
  function quad(to, from = { x: 0, y: 0, width: 1, height: 1 }) {
    gl.uniform4f(u.rect, to.x, to.y, to.width, to.height);
    gl.uniform4f(u.crop, from.x, from.y, from.width, from.height);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function setEffect(effect, width, height) {
    gl.uniform1i(u.effect, effect || 0);
    if (effect) gl.uniform2f(u.texel, ...stepOf(width, height));
  }
  /** Sunglasses, snow and so on, over a video. Shapes that stand still are drawn once. */
  function addExtra(id, filter, to) {
    const isStill = filter.extra === "still";
    const scale = isStill ? 1 : Math.min(1, EXTRA_SIZE / Math.max(to.width, to.height));
    const [width, height] = [Math.round(to.width * scale), Math.round(to.height * scale)];
    if (!extras.has(id)) extras.set(id, new OffscreenCanvas(width, height));
    const shapes = extras.get(id);
    use(`extra ${id}`, isStill ? `${filter.id} ${width}x${height}` : performance.now(), () => {
      Object.assign(shapes, { width, height }); // also clears it
      const ctx2d = shapes.getContext("2d");
      ctx2d.scale(scale, scale);
      drawExtra(ctx2d, filter.id, { x: 0, y: 0, width: to.width, height: to.height });
      return shapes;
    });
    quad(to);
  }

  return {
    canvas,
    isLost: () => gl.isContextLost(),
    /** version: changes with the scene. frames: Map of tile id -> VideoFrame. finish(ctx): last drawing on top. */
    draw(version, frames, people, options, finish) {
      const sizes = [...frames].map(([id, f]) => `${id}:${f.videoWidth}x${f.videoHeight}`).sort().join();
      const key = `${version}|${sizes}`;
      if (key !== coverKey) {
        coverKey = key;
        holes = [];
        rings = [];
        drawLayout(ctx, "16:9", people, { ...options, onVideo: (hole) => holes.push(hole), onRing: (box, color) => rings.push({ box, colors: tileTheme(color).ringColors.slice(0, MAX_COLORS) }) });
        finish(ctx);
        for (const [name, { texture }] of textures) {
          if (name === "cover" || holes.some((h) => name === h.id || name === `blur ${h.id}` || (h.filter && name === `extra ${h.id}`))) continue;
          gl.deleteTexture(texture);
          textures.delete(name);
        }
        for (const id of extras.keys()) if (!holes.some((h) => h.id === id && h.filter)) extras.delete(id);
      }
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(u.ring, 0);
      gl.uniform1f(u.time, (performance.now() / 1000) % 1000);
      for (const { id, blur, from, to, filter: filterId } of holes) {
        const frame = frames.get(id);
        const filter = filterOf(filterId);
        if (blur) {
          use(`blur ${id}`, frame, () => {
            blur.paint(small, frame);
            return small;
          });
          setEffect(coversSides(filterId) && filter.effect, small.width, small.height);
          quad(blur.box);
        }
        const [w, h] = [frame.videoWidth, frame.videoHeight];
        use(id, frame, () => frame, to.width / from.width < 0.7);
        setEffect(filter?.effect, w, h);
        quad(to, { x: from.x / w, y: from.y / h, width: from.width / w, height: from.height / h });
        setEffect(0);
        if (filter?.extra) addExtra(id, filter, to);
      }
      use("cover", coverKey, () => cover);
      quad({ x: 0, y: 0, width: WIDTH, height: HEIGHT });
      gl.uniform1f(u.ring, RING.width);
      gl.uniform1f(u.corner, RING.radius);
      gl.uniform1f(u.angle, turnOf(performance.now()));
      for (const { box, colors } of rings) {
        gl.uniform1i(u.count, colors.length);
        gl.uniform3fv(u.colors, colors.flatMap(toRgb));
        quad(box);
      }
    },
  };
}
