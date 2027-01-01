import { lookOf, TINTS } from "./list.js";
import { fragmentOf, isEveryPicture, VERTEX } from "./shaders.js";

const MEASURE_EVERY = 3; // pictures
const FOLLOW = 0.06; // share of a new measurement: slow, so the light never jumps
const LIMIT = 0.15; // most change of one color for the white balance
const limit = (v, low, high) => Math.min(high, Math.max(low, v));
const colorOf = (i) => [1, 3, 5].map((at) => parseInt(TINTS[i][1].slice(at, at + 2), 16) / 255);

/**
 * Draws looks on pictures, on the graphics chip: one pass for each, always with the same textures.
 * Works in a worker and on the page. makeCanvas(): a new canvas. Returns null where that is not possible.
 */
export function createLookRenderer(makeCanvas) {
  const canvas = makeCanvas();
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "low-power" });
  if (!gl) return null;
  const numbers = makeCanvas();
  Object.assign(numbers, { width: 32, height: 18 });
  const numbersCtx = numbers.getContext("2d", { willReadFrequently: true });
  const programs = new Map();
  let measured = null;
  let count = 0;

  const texture = () => {
    const made = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, made);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return made;
  };
  const input = texture();
  const between = texture();
  const areas = { enhance: texture(), natural: texture() };
  const hasArea = { enhance: false, natural: false };
  const share = { enhance: 0, natural: 0 }; // comes and goes softly when the face is found or lost
  const buffer = gl.createFramebuffer();
  let betweenSize = "";

  function programOf(look) {
    if (programs.has(look.id)) return programs.get(look.id);
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragmentOf(look)]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const info = gl.getAttachedShaders(program).map((s) => gl.getShaderInfoLog(s)).join(" ");
      throw new Error(gl.isContextLost() ? "The graphics chip restarted." : `Look ${look.id}: ${info || gl.getProgramInfoLog(program)}`);
    }
    const places = new Map();
    const entry = { program, at: (name) => places.get(name) ?? (places.set(name, gl.getUniformLocation(program, name)), places.get(name)) };
    programs.set(look.id, entry);
    return entry;
  }

  /** Brightness and color of the whole picture, from a tiny copy. */
  function measure(source) {
    numbersCtx.drawImage(source, 0, 0, 32, 18);
    const { data } = numbersCtx.getImageData(0, 0, 32, 18);
    const lights = [];
    const gray = [0, 0, 0];
    let weights = 0;
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255];
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      lights.push(l);
      // Pale places say most about the color of the light; strong colors, black and white say little.
      const weight = Math.max(0, 1 - (Math.max(r, g, b) - Math.min(r, g, b)) * 2.6) * (l > 0.12 && l < 0.94 ? 1 : 0);
      weights += weight;
      [r, g, b].forEach((v, k) => (gray[k] += v * weight));
    }
    lights.sort((a, b) => a - b);
    const mean = lights.reduce((sum, v) => sum + v, 0) / lights.length;
    const share = limit(weights / (lights.length * 0.12), 0, 1); // too little gray: no correction
    const level = (gray[0] + gray[1] + gray[2]) / 3 || 1;
    const now = {
      mean,
      low: lights[Math.floor(lights.length * 0.03)],
      high: lights[Math.floor(lights.length * 0.97)],
      balance: gray.map((v) => 1 + limit(level / (v || level) - 1, -LIMIT, LIMIT) * share),
    };
    if (!measured) measured = { ...now, steady: mean };
    const follow = (old, next) => old + (next - old) * FOLLOW;
    // A real change of light is followed a little faster than flicker.
    measured.steady += (mean - measured.steady) * (Math.abs(mean - measured.steady) > 0.12 ? 0.2 : 0.04);
    measured.now = mean;
    for (const key of ["mean", "low", "high"]) measured[key] = follow(measured[key], now[key]);
    measured.balance = measured.balance.map((old, i) => follow(old, now.balance[i]));
  }

  function toneOf() {
    const { mean, low, high, steady, now } = measured;
    // A normal room is left alone: a bright wall must not make a dark face darker.
    const seen = limit(mean, 0.05, 0.95);
    const gamma = limit(Math.log(limit(seen, 0.42, 0.68)) / Math.log(seen), 0.6, 1.35);
    return [gamma, low, high, limit(steady / Math.max(now, 0.02), 0.86, 1.16)];
  }

  return {
    canvas,
    /** Where a pack's look works: a canvas, or { data, width, height } with one byte for each place. null: nowhere known. */
    setArea(pack, area) {
      hasArea[pack] = Boolean(area);
      if (!area) return;
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, areas[pack]);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      if (area.data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, area.width, area.height, 0, gl.RED, gl.UNSIGNED_BYTE, area.data);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, area);
    },
    /**
     * looks: [{ id, level, isBasic, usual: average color of its area }], in this order. time in seconds.
     * A look that waits for its area (not basic, nothing found) leaves the picture as it is.
     */
    draw(source, width, height, looks, { time, tints }) {
      if (gl.isContextLost()) throw new Error("The graphics chip restarted.");
      if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
      if (!measured || looks.some((l) => isEveryPicture(l.id)) || count++ % MEASURE_EVERY === 0) measure(source);
      gl.viewport(0, 0, width, height);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, input);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      for (const pack in share) share[pack] += Math.sign(hasArea[pack] - share[pack]) * Math.min(Math.abs(hasArea[pack] - share[pack]), 0.1);
      looks.forEach((chosen, i) => {
        const look = lookOf(chosen.id);
        const isLast = i === looks.length - 1;
        const { program, at } = programOf(look);
        gl.useProgram(program);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, i ? between : input);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, areas[look.pack]);
        gl.uniform1i(at("video"), 0);
        gl.uniform1i(at("areas"), 1);
        gl.uniform2f(at("size"), width, height);
        gl.uniform1f(at("k"), (chosen.level / 100) * (look.area && !chosen.isBasic ? share[look.pack] : 1));
        gl.uniform1f(at("time"), time % 1000);
        gl.uniform1i(at("isBasic"), chosen.isBasic ? 1 : 0);
        gl.uniform3f(at("usual"), ...(chosen.usual || [0.6, 0.48, 0.4]));
        gl.uniform3f(at("balance"), ...measured.balance);
        gl.uniform4f(at("tone"), ...toneOf());
        gl.uniform3f(at("tintA"), ...colorOf(tints[0]));
        gl.uniform3f(at("tintB"), ...colorOf(tints[1]));
        gl.uniform1f(at("turn"), isLast ? -1 : 1);
        if (!isLast) {
          gl.activeTexture(gl.TEXTURE2);
          gl.bindTexture(gl.TEXTURE_2D, between);
          if (betweenSize !== `${width}x${height}`) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          betweenSize = `${width}x${height}`;
          gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, between, 0);
        } else gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });
      return canvas;
    },
    /** Another camera: its light has nothing to do with the last one. */
    forget: () => (measured = null),
    close: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}
