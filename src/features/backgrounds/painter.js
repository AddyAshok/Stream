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
uniform sampler2D mask;
uniform sampler2D scene;
uniform vec2 texel; // one step in the mask
uniform vec2 crop;  // visible part of the scene
out vec4 color;
void main() {
  float m = texture(mask, at).r * 0.4;
  m += 0.15 * (texture(mask, at + vec2(texel.x, 0.0)).r + texture(mask, at - vec2(texel.x, 0.0)).r + texture(mask, at + vec2(0.0, texel.y)).r + texture(mask, at - vec2(0.0, texel.y)).r);
  vec3 back = texture(scene, (at - 0.5) * crop + 0.5).rgb;
  color = vec4(mix(back, texture(video, at).rgb, smoothstep(0.38, 0.72, m)), 1.0);
}`;
const NAMES = ["video", "mask", "scene"];

/** Scene, then the person, in one pass on the graphics chip. Returns null where that is not possible. */
export function createPainter() {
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
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  NAMES.forEach((name, unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.uniform1i(gl.getUniformLocation(program, name), unit);
  });
  const texel = gl.getUniformLocation(program, "texel");
  const crop = gl.getUniformLocation(program, "crop");
  let sceneRatio = 1;
  const fill = (unit, source) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  };
  return {
    setScene(picture) {
      fill(2, picture);
      sceneRatio = picture.width / picture.height;
    },
    setMask(values, width, height) {
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, width, height, 0, gl.RED, gl.UNSIGNED_BYTE, values);
      gl.uniform2f(texel, 1 / width, 1 / height);
    },
    /** Draws at the size of the video, so the call sends the same as before. */
    draw(frame, width, height) {
      if (gl.isContextLost()) throw new Error("The graphics chip restarted.");
      if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
      gl.viewport(0, 0, width, height);
      fill(0, frame);
      const ratio = width / height / sceneRatio;
      gl.uniform2f(crop, Math.min(1, ratio), Math.min(1, 1 / ratio)); // the scene fills the picture, never stretched
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return canvas;
    },
  };
}
