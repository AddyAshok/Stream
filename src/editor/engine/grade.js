/** Color grading, LUTs, green screen and background blur, all on the GPU (WebGL2). */
const VERTEX = `#version 300 es
in vec2 p; out vec2 uv; void main() { uv = vec2(p.x, -p.y) * 0.5 + 0.5; /* top row first, like the pictures */ gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAGMENT = `#version 300 es
precision highp float; precision highp sampler3D;
in vec2 uv; out vec4 result;
uniform sampler2D picture, curves, mask; uniform sampler3D lut;
uniform float brightness, contrast, saturation, temperature, tint, vignette, lutMix, lutSize;
uniform vec3 keyColor, backColor; uniform vec2 keyRange; uniform float keyOn, backMode, blurAmount; uniform vec2 pixel;
vec2 chromaOf(vec3 c) { return vec2(-0.169 * c.r - 0.331 * c.g + 0.5 * c.b, 0.5 * c.r - 0.419 * c.g - 0.081 * c.b); }
vec3 blurred() {
  vec3 sum = vec3(0.0); float level = blurAmount * 5.0; float reach = blurAmount * 26.0;
  for (int i = 0; i < 16; i++) {
    float r = sqrt((float(i) + 0.5) / 16.0) * reach; float a = float(i) * 2.399963;
    sum += textureLod(picture, uv + vec2(cos(a), sin(a)) * r * pixel, level).rgb;
  }
  return sum / 16.0;
}
void main() {
  vec4 source = texture(picture, uv); vec3 c = source.rgb; float alpha = source.a;
  if (keyOn > 0.5) {
    float away = distance(chromaOf(c), chromaOf(keyColor));
    float keep = smoothstep(keyRange.x, keyRange.x + keyRange.y + 0.001, away);
    alpha *= keep;
    if (keyColor.g > keyColor.r && keyColor.g > keyColor.b) c.g = min(c.g, max(c.r, c.b) + 0.1 * keep);
  }
  if (backMode > 0.5) {
    float person = smoothstep(0.3, 0.7, texture(mask, uv).r);
    if (backMode < 1.5) c = mix(blurred(), c, person);
    else if (backMode < 2.5) c = mix(backColor, c, person);
    else alpha *= person;
  }
  c += brightness * 0.5;
  c = (c - 0.5) * (1.0 + contrast) + 0.5;
  c *= vec3(1.0 + temperature * 0.25, 1.0 + tint * -0.12, 1.0 - temperature * 0.25);
  float light = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = clamp(mix(vec3(light), c, 1.0 + saturation), 0.0, 1.0);
  vec3 at = c * (255.0 / 256.0) + 0.5 / 256.0;
  c = vec3(texture(curves, vec2(at.r, 0.5)).r, texture(curves, vec2(at.g, 0.5)).g, texture(curves, vec2(at.b, 0.5)).b);
  if (lutMix > 0.0) c = mix(c, texture(lut, c * (lutSize - 1.0) / lutSize + 0.5 / lutSize).rgb, lutMix);
  c *= 1.0 - vignette * smoothstep(0.35, 0.95, distance(uv, vec2(0.5)) * 1.25);
  result = vec4(clamp(c, 0.0, 1.0) * alpha, alpha);
}`;

const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** Five offsets (blacks to whites, in percent) to a smooth 256-step curve. */
export function curveTable(points) {
  return Array.from({ length: 256 }, (_, i) => {
    const at = (i / 255) * 4;
    const k = Math.min(3, Math.floor(at));
    const f = at - k;
    const [a, b, c, d] = [points[Math.max(0, k - 1)], points[k], points[k + 1], points[Math.min(4, k + 2)]];
    const offset = b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
    return Math.min(255, Math.max(0, i + offset * 2.55));
  });
}

/** Reads a .cube file. */
export function parseCube(text) {
  const size = Number(/LUT_3D_SIZE\s+(\d+)/.exec(text)?.[1]);
  const rows = text.split(/\r?\n/).filter((line) => /^\s*-?[\d.]/.test(line)).map((line) => line.trim().split(/\s+/).map(Number));
  if (!size || size > 65 || rows.length !== size ** 3) throw new Error("This is not a valid 3D .cube LUT file.");
  const data = new Uint8Array(size ** 3 * 4);
  rows.forEach((rgb, i) => data.set([...rgb.slice(0, 3).map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255)), 255], i * 4));
  return { size, data };
}

const isFlat = (color) =>
  ["brightness", "contrast", "saturation", "temperature", "tint", "vignette"].every((k) => !color[k])
  && Object.values(color.curves).every((points) => points.every((v) => !v)) && !color.lutId;
export const needsGrade = (item) => !isFlat(item.color) || item.chroma.on || (item.backdrop.mode !== "none" && item.backdrop.maskId);

export function createGrader() {
  const canvas = new OffscreenCanvas(16, 16);
  const gl = canvas.getContext("webgl2", { premultipliedAlpha: true, preserveDrawingBuffer: true });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const place = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(place);
  gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 0, 0);
  const uniform = (name) => gl.getUniformLocation(program, name);
  const names = ["brightness", "contrast", "saturation", "temperature", "tint", "vignette", "lutMix", "lutSize", "keyColor", "backColor", "keyRange", "keyOn", "backMode", "blurAmount", "pixel"];
  const at = Object.fromEntries(names.map((n) => [n, uniform(n)]));
  const texture = (unit, target, filter) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(target, t);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(target, side, gl.CLAMP_TO_EDGE);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  };
  texture(0, gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR);
  texture(1, gl.TEXTURE_2D, gl.LINEAR);
  texture(2, gl.TEXTURE_2D, gl.LINEAR);
  texture(3, gl.TEXTURE_3D, gl.LINEAR);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA, 1, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  ["picture", "curves", "mask", "lut"].forEach((name, unit) => gl.uniform1i(uniform(name), unit));
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  let curvesNow = "";
  let lutNow = null;

  /** Returns a canvas that is valid until the next call. mask: { data, width, height } or null. */
  return function grade(item, image, width, height, { lut, mask }) {
    const { color, chroma, backdrop } = item;
    const w = Math.max(2, Math.round(width));
    const h = Math.max(2, Math.round(height));
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    gl.viewport(0, 0, w, h);
    const mode = mask ? { blur: 1, color: 2, remove: 3 }[backdrop.mode] || 0 : 0;

    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);

    const key = JSON.stringify(color.curves);
    if (key !== curvesNow) {
      curvesNow = key;
      const master = curveTable(color.curves.master);
      const [r, g, b] = ["red", "green", "blue"].map((c) => curveTable(color.curves[c]));
      const data = new Uint8Array(1024);
      master.forEach((v, i) => data.set([r[Math.round(v)], g[Math.round(v)], b[Math.round(v)], 255], i * 4));
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    }
    if (mode) {
      gl.activeTexture(gl.TEXTURE2);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, mask.width, mask.height, 0, gl.RED, gl.UNSIGNED_BYTE, mask.data);
    }
    if (lut && lut !== lutNow) {
      lutNow = lut;
      gl.activeTexture(gl.TEXTURE3);
      gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA, lut.size, lut.size, lut.size, 0, gl.RGBA, gl.UNSIGNED_BYTE, lut.data);
    }
    for (const n of ["brightness", "contrast", "saturation", "temperature", "tint", "vignette"]) gl.uniform1f(at[n], color[n] / 100);
    gl.uniform1f(at.lutMix, lut ? color.lutMix / 100 : 0);
    gl.uniform1f(at.lutSize, lut?.size || 2);
    gl.uniform1f(at.keyOn, chroma.on ? 1 : 0);
    gl.uniform3fv(at.keyColor, hexToRgb(chroma.color));
    gl.uniform2f(at.keyRange, chroma.similarity / 150, chroma.smooth / 150);
    gl.uniform1f(at.backMode, mode);
    gl.uniform3fv(at.backColor, hexToRgb(backdrop.color));
    gl.uniform1f(at.blurAmount, backdrop.blur / 100);
    gl.uniform2f(at.pixel, 1 / w, (1 / h));
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return canvas;
  };
}
