import { BORDER, HEIGHT, PALETTES, WIDTH } from "./config.js";
import { borderAngle } from "./compose.js";
import { overlayBox } from "./overlay.js";

const VERTEX = `#version 300 es
uniform vec4 rect; // x, y, w, h in 1920x1080
out vec2 at;
void main() {
  at = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec2 p = (rect.xy + at * rect.zw) / vec2(${WIDTH}.0, ${HEIGHT}.0);
  gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 at;
uniform sampler2D image;
uniform bool isCamera;
uniform vec4 rect;
uniform vec2 crop;     // the part of the camera picture that is shown
uniform float corner;  // radius in pixels, or -1 for a circle
uniform float ring;    // width of the border, 0 for none
uniform float angle;
uniform float soft;    // one pixel of the video
uniform vec3 colors[4];
out vec4 color;

/** Distance to the edge of the shape: below 0 inside. */
float edge(vec2 p, vec2 half_) {
  if (corner < 0.0) {
    vec2 q = p / half_;
    float f = length(q);
    return f < 0.01 ? -min(half_.x, half_.y) : (f - 1.0) * f / length(q / half_);
  }
  vec2 q = abs(p) - half_ + corner;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - corner;
}

void main() {
  if (!isCamera) {
    color = vec4(texture(image, at).rgb, 1.0);
    return;
  }
  vec2 p = (at - 0.5) * rect.zw;
  float d = edge(p, rect.zw / 2.0);
  vec3 picture = texture(image, (at - 0.5) * crop + 0.5, -0.5).rgb;
  float turn = fract((atan(p.y, p.x) - angle) / 6.2831853) * 4.0;
  int i = int(turn) % 4;
  vec3 light = mix(colors[i], colors[(i + 1) % 4], fract(turn));
  float onRing = ring > 0.0 ? clamp(0.5 + (d + ring) / soft, 0.0, 1.0) : 0.0;
  color = vec4(mix(picture, light, onRing), clamp(0.5 - d / soft, 0.0, 1.0));
}`;

const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/**
 * Draws the class on the graphics chip: about three times as fast as a 2D canvas, because a new
 * picture is copied there once and not converted again for every frame.
 * Returns null when the browser cannot do this.
 */
export function createGlPainter(height) {
  const canvas = new OffscreenCanvas(Math.round((height * WIDTH) / HEIGHT), height);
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
    console.warn("Class recording draws without WebGL:", gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);
  const at = (name) => gl.getUniformLocation(program, name);
  const u = Object.fromEntries(["rect", "isCamera", "crop", "corner", "ring", "angle", "soft", "colors"].map((name) => [name, at(name)]));
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform1f(u.soft, HEIGHT / height);
  gl.clearColor(0, 0, 0, 1);

  /** hasSizes: smaller copies for clean shrinking, for the camera. */
  function createLayer(hasSizes) {
    const texture = gl.createTexture();
    let current = null;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, hasSizes ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    return (frame) => {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      if (frame === current) return;
      current = frame;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, frame);
      if (hasSizes) gl.generateMipmap(gl.TEXTURE_2D);
    };
  }
  const useScreen = createLayer(false);
  const useCamera = createLayer(true);

  return {
    canvas,
    isLost: () => gl.isContextLost(),
    draw(screen, camera, look) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (screen) {
        const scale = Math.min(WIDTH / screen.displayWidth, HEIGHT / screen.displayHeight);
        const [w, h] = [Math.round(screen.displayWidth * scale), Math.round(screen.displayHeight * scale)];
        useScreen(screen);
        gl.uniform1i(u.isCamera, 0);
        gl.uniform4f(u.rect, Math.round((WIDTH - w) / 2), Math.round((HEIGHT - h) / 2), w, h);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      if (!camera) return;
      const { x, y, w, h } = overlayBox(look);
      const scale = Math.min(camera.displayWidth / w, camera.displayHeight / h);
      useCamera(camera);
      gl.uniform1i(u.isCamera, 1);
      gl.uniform4f(u.rect, x, y, w, h);
      gl.uniform2f(u.crop, (w * scale) / camera.displayWidth, (h * scale) / camera.displayHeight);
      gl.uniform1f(u.corner, look.shape === "circle" ? -1 : (Math.min(w, h) * look.radius) / 100);
      gl.uniform1f(u.ring, look.hasBorder ? BORDER : 0);
      gl.uniform1f(u.angle, borderAngle(look));
      gl.uniform3fv(u.colors, PALETTES[look.palette].colors.flatMap(toRgb));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}
