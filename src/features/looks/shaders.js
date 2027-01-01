/**
 * How each look changes one pixel. c: its color; k: intensity, 0 to 1; a: how much this place counts
 * (1 inside the area, or a small share everywhere when there is no area). Every result is mixed in by k.
 * Limits are here: at k = 1 a look is as strong as it may get.
 */
const COMMON = `#version 300 es
precision highp float;
in vec2 at;
uniform sampler2D video;
uniform sampler2D areas;
uniform vec2 size;
uniform float k;
uniform float time;
uniform int isBasic;     // no finder: gentle, whole picture
uniform vec3 usual;      // average color of the area
uniform vec3 balance;    // what makes gray things gray
uniform vec4 tone;       // gamma for a normal brightness, darkest, brightest, correction of flicker
uniform vec3 tintA;
uniform vec3 tintB;
out vec4 color;
float light(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 vivid(vec3 c, float s) { return mix(vec3(light(c)), c, s); }
/** The picture, softened over this share of its width. */
vec3 soft(vec2 uv, float share) {
  float lod = max(0.0, log2(size.x * share));
  vec2 d = vec2(share * 0.5, share * 0.5 * size.x / size.y);
  return (textureLod(video, uv, lod).rgb * 2.0 + textureLod(video, uv + d, lod).rgb + textureLod(video, uv - d, lod).rgb
    + textureLod(video, uv + vec2(d.x, -d.y), lod).rgb + textureLod(video, uv + vec2(-d.x, d.y), lod).rgb) / 6.0;
}
/** Neighbors with a similar color only, so edges stay. */
vec3 calm(vec2 uv, vec3 c, float pixels, float strict) {
  vec3 sum = c;
  float all = 1.0;
  for (int i = 0; i < 12; i++) {
    float turn = float(i) * 2.39996;
    vec3 n = textureLod(video, uv + vec2(cos(turn), sin(turn)) * sqrt((float(i) + 0.5) / 12.0) * pixels / size, 0.0).rgb;
    vec3 d = n - c;
    float w = exp(-dot(d, d) * strict);
    sum += n * w;
    all += w;
  }
  return sum / all;
}
/** Fine detail, limited, and never beyond what is around: no halos. */
vec3 crisp(vec2 uv, vec3 c, float pixels, float much, float limit) {
  vec2 d = pixels / size;
  vec3 n = textureLod(video, uv + vec2(0.0, -d.y), 0.0).rgb, s = textureLod(video, uv + vec2(0.0, d.y), 0.0).rgb;
  vec3 w = textureLod(video, uv + vec2(-d.x, 0.0), 0.0).rgb, e = textureLod(video, uv + vec2(d.x, 0.0), 0.0).rgb;
  float more = clamp(light(c - (n + s + w + e) * 0.25) * much, -limit, limit);
  vec3 low = min(c, min(min(n, s), min(w, e))), high = max(c, max(max(n, s), max(w, e)));
  return clamp(c + more, low - 0.015, high + 0.015);
}
/** 1 for skin like this person's own, whatever its tone; 0 for other colors and for what is much darker, like hair. */
float like(vec3 c) {
  vec2 d = (c.rb - light(c)) / max(light(c), 0.08) - (usual.rb - light(usual)) / max(light(usual), 0.08);
  return (1.0 - smoothstep(0.22, 0.6, length(d))) * smoothstep(0.28, 0.5, light(c) / max(light(usual), 0.05));
}
float noise(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + time * 7.13) * 43758.5453); }
float corner(vec2 uv) { return length((uv - 0.5) * vec2(1.0, 0.86)) * 1.5; }
vec3 screen(vec3 a, vec3 b) { return 1.0 - (1.0 - a) * (1.0 - b); }
vec3 look(vec2 uv, vec3 c, float a) {
`;
const END = `
}
void main() {
  vec3 c = textureLod(video, at, 0.0).rgb;
  float a = AREA;
  vec3 next = clamp(look(at, c, a), 0.0, 1.0);
  color = vec4(mix(c, next, k) + (noise(at * size) - 0.5) / 255.0, 1.0); // the noise, half a step, prevents bands
}`;

const LOOKS = {
  // ---- Cinematic ----
  teal: `float l = light(c);
    vec3 g = mix(c * vec3(0.8, 1.02, 1.14) + vec3(0.0, 0.012, 0.03), c * vec3(1.13, 1.01, 0.82) + vec3(0.02, 0.0, 0.0), smoothstep(0.18, 0.62, l));
    return mix(g, g * g * (3.0 - 2.0 * g), 0.25);`,
  golden: `float top = 1.0 - uv.y;
    return screen(c * mix(vec3(1.05, 0.99, 0.9), vec3(1.12, 1.0, 0.76), top), vec3(0.3, 0.16, 0.03) * top * 0.85);`,
  moody: `vec3 g = c * mix(vec3(0.68, 0.82, 1.06), vec3(0.8, 0.9, 1.04), uv.y);
    return mix(g, vec3(0.3, 0.36, 0.44), 0.1);`,
  fade: `return vivid(c * 0.8 + 0.1, 0.82) + vec3(0.008, 0.0, -0.004);`,
  film: `vec3 g = vivid(c, 0.75) * vec3(1.1, 1.0, 0.8) * 0.94 + vec3(0.05, 0.035, 0.02);
    g += (noise(floor(uv * size * 0.7)) - 0.5) * 0.05;
    return g * (1.0 - 0.32 * smoothstep(0.45, 1.1, corner(uv)));`,
  vignette: `return c * (1.0 - 0.62 * smoothstep(0.38, 1.1, corner(uv)));`,
  tint: `vec3 t = mix(tintA, tintB, smoothstep(0.05, 0.95, uv.x * 0.45 + uv.y * 0.55));
    vec3 s = mix(2.0 * c * t + c * c * (1.0 - 2.0 * t), sqrt(c) * (2.0 * t - 1.0) + 2.0 * c * (1.0 - t), step(0.5, t));
    return mix(s, t, 0.16);`,
  duotone: `float l = smoothstep(0.02, 0.95, light(c));
    return mix(vec3(0.05, 0.1, 0.32), vec3(1.0, 0.92, 0.72), l);`,
  bloom: `vec3 near = max(soft(uv, 0.02) - 0.52, 0.0), far = max(soft(uv, 0.06) - 0.5, 0.0);
    return screen(c, (near * 0.5 + far * 0.55) * vec3(1.05, 1.0, 0.94));`,
  leak: `float x = uv.x + (uv.y - 0.5) * 0.45;
    float mid = 0.5 + 0.62 * sin(time * 0.16);
    float band = exp(-pow((x - mid) / 0.2, 2.0)) + 0.5 * exp(-pow((x - mid - 0.24) / 0.09, 2.0));
    return screen(c, vec3(0.62, 0.26, 0.07) * band * (0.75 + 0.25 * sin(uv.y * 3.0 + time * 0.3)));`,

  // ---- Skin ----
  glow: `vec3 g = screen(c, vec3(0.13, 0.085, 0.045) * (0.4 + light(c)));
    return mix(c, g * vec3(1.03, 1.0, 0.97), a);`,
  even: `if (isBasic == 1) return mix(c, vivid(c, 0.94) + 0.012, a);
    vec3 off = soft(uv, 0.035) - usual;
    return c - clamp(off - light(off) * 0.55, -0.12, 0.12) * a * 0.7;`,
  warmth: `return mix(c, c * vec3(1.09, 1.005, 0.9), a);`,
  cool: `float red = max(0.0, c.r - max(c.g, c.b));
    return mix(c, c + vec3(-0.22, 0.03, 0.08) * red, a);`,
  clarity: `vec3 base = calm(uv, c, 5.0 * size.x / 1280.0 + 2.0, 110.0);
    vec3 fine = c - calm(uv, c, 1.6, 110.0);
    return mix(c, base + fine * 0.7, a * 0.8);`,
  brighten: `return mix(c, pow(c, vec3(0.74)), a);`,
  tan: `return mix(c, vivid(c * vec3(1.04, 0.93, 0.79), 1.06), a);`,
  porcelain: `vec3 base = calm(uv, c, 5.0 * size.x / 1280.0 + 2.0, 90.0) + (c - calm(uv, c, 1.6, 90.0)) * 0.7;
    vec3 mid = isBasic == 1 ? vec3(0.55) : usual;
    return mix(c, mix(base, mid, 0.18) * 1.06 + 0.012, a);`,
  deep: `vec3 g = vivid(c, 1.16);
    g *= 1.0 - 0.1 * (1.0 - smoothstep(0.1, 0.5, light(c)));
    if (isBasic == 0) g -= clamp((soft(uv, 0.035) - usual) * 0.35, -0.06, 0.06);
    return mix(c, g, a);`,
  matte: `float top = isBasic == 1 ? 0.68 : light(usual) * 1.22;
    float over = max(0.0, light(c) - top);
    vec3 g = c * (1.0 - 0.62 * over / max(light(c), 0.05));
    return mix(c, isBasic == 1 ? g : mix(g, usual * light(g) / max(light(usual), 0.05), smoothstep(0.0, 0.3, over) * 0.6), a);`,

  // ---- Light and color ----
  exposure: `return pow(c, vec3(tone.x));`,
  balance: `vec3 g = c * balance;
    return g * light(c) / max(light(g), 0.02);`,
  shadows: `float dark = 1.0 - smoothstep(0.03, 0.34, light(soft(uv, 0.004)) * 0.8 + light(c) * 0.2);
    return c * (1.0 + 0.62 * dark) + 0.01 * dark;`,
  highlights: `float l = light(soft(uv, 0.004)) * 0.8 + light(c) * 0.2;
    return c * (1.0 - 0.24 * smoothstep(0.74, 1.0, l));`,
  sharpen: `return crisp(uv, c, 1.0, 1.5, 0.07);`,
  denoise: `float dark = 1.0 - smoothstep(0.15, 0.75, light(c));
    vec3 g = calm(uv, c, 2.6, mix(420.0, 160.0, dark));
    return mix(c, g, 0.6 + 0.4 * dark);`,
  dehaze: `float low = min(tone.y, 0.2) * 0.5;
    vec3 g = (c - low) / (1.0 - low);
    return vivid(mix(g, g * g * (3.0 - 2.0 * g), 0.12), 1.06);`,
  vibrance: `float s = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
    float skin = step(c.b, c.g) * step(c.g, c.r) * smoothstep(0.03, 0.12, c.r - c.b);
    return vivid(c, 1.0 + 0.6 * (1.0 - smoothstep(0.05, 0.55, s)) * (1.0 - 0.8 * skin));`,
  accuracy: `vec3 g = c * mix(vec3(1.0), balance, 0.75);
    g *= light(c) / max(light(g), 0.02);
    return mix(g, pow(g, vec3(tone.x)), 0.3);`,
  backblur: `if (isBasic == 1) a = 1.0 - smoothstep(0.42, 0.95, length((uv - vec2(0.5, 0.58)) * vec2(1.7, 1.15)));
    vec3 sum = vec3(0.0);
    float all = 0.0;
    for (int i = 0; i < 20; i++) { // only from the background, so the person does not glow
      float turn = float(i) * 2.39996;
      vec2 p = uv + vec2(cos(turn), sin(turn)) * sqrt((float(i) + 0.5) / 20.0) * vec2(0.011, 0.011 * size.x / size.y);
      float w = isBasic == 1 ? 1.0 : 1.02 - smoothstep(0.15, 0.6, texture(areas, p).r);
      sum += textureLod(video, p, max(0.0, log2(size.x * 0.0035))).rgb * w;
      all += w;
    }
    return mix(sum / all, c, smoothstep(0.35, 0.75, a));`,
  eyeclarity: `return mix(c, crisp(uv, c, 1.4, isBasic == 1 ? 1.0 : 2.2, 0.1), a);`,
  undereye: `if (isBasic == 1) return c * (1.0 + 0.1 * (1.0 - smoothstep(0.1, 0.45, light(c))));
    float dark = clamp(light(usual) - light(soft(uv, 0.012)), 0.0, 0.2);
    return mix(c, c * (1.0 + dark * 1.3) + (usual - c) * 0.07, a);`,
  lips: `if (isBasic == 1) return vivid(c, 1.05);
    vec3 off = soft(uv, 0.012) - usual;
    return mix(c, vivid(c - clamp(off, -0.1, 0.1) * 0.5, 1.1), a);`,
  whites: `float s = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
    float pale = (1.0 - smoothstep(0.16, 0.42, s)) * smoothstep(0.25, 0.5, light(c));
    float yellow = max(0.0, min(c.r, c.g) - c.b);
    return mix(c, c + vec3(-0.12, -0.08, 0.72) * yellow + 0.035, a * pale);`,
  hair: `if (isBasic == 1) return crisp(uv, c, 1.0, 0.8, 0.04);
    float edge = smoothstep(0.04, 0.3, a) * (1.0 - smoothstep(0.7, 0.97, a));
    vec3 g = calm(uv, c, 2.2, 260.0); // the color noise of the video on the edge
    return mix(c, crisp(uv, g, 1.2, 1.6, 0.08), edge);`,
  steady: `return c * tone.w;`,
  hdr: `float near = clamp(mix(light(soft(uv, 0.004)), light(soft(uv, 0.05)), 0.25), 0.05, 1.0); // mostly the place itself: no halos
    float want = mix(near, clamp(near, 0.3, 0.68), 0.5);
    vec3 g = c * clamp(want / near, 0.8, 1.45);
    return g - max(g - 0.9, 0.0) * 0.5;`,
};

const SKIN = `isBasic == 1 ? 0.4 : texture(areas, at).r * like(c)`;
const PLAIN = `isBasic == 1 ? 0.4 : texture(areas, at).r`;
export const fragmentOf = ({ id, area }) => COMMON + LOOKS[id] + END.replace("AREA", area === "skin" ? SKIN : area ? PLAIN : "1.0");
/** Looks that need the numbers from measure() for every picture. */
export const isEveryPicture = (id) => id === "steady";

export const VERTEX = `#version 300 es
uniform float turn; // -1: for the canvas, 1: for a texture that is read again
out vec2 at;
void main() {
  at = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  gl_Position = vec4(at.x * 2.0 - 1.0, (at.y * 2.0 - 1.0) * turn, 0.0, 1.0);
}`;
