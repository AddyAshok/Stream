/**
 * One theme per person, in the order people are in the meeting (up to 6). The page and the
 * recordings both use this list, so a person looks the same everywhere.
 *
 * solid: main color. ring: turning gradient. pipe: the two colors inside the pipe. code: light
 * color for the characters. text: what flows. The border and the characters use gradients made
 * from these. Every gradient ends on its first color, so it repeats without a jump.
 */
const THEMES = [
  { // gold and orange, JavaScript
    solid: "#f5a623", ring: ["#8a4b00", "#f5a623", "#ffe9b8", "#ff7a18"], pipe: ["#7a4300", "#8f1f00"], code: "#ffe1a0",
    text: "const call = async () => { await join(room); } ☼ if (live) return [1, 0]; ♪ {...me} && ok?.() ☼ ",
  },
  { // emerald and lime, Python
    solid: "#17c37b", ring: ["#064e3b", "#17c37b", "#d6ffe9", "#b6f000"], pipe: ["#06603f", "#4d6600"], code: "#a4ffd6",
    text: "def join(self, *args): ∞ for x in range(6): yield x ** 2 √ @live ∑ lambda n: n % 2 ≈ __init__ π ",
  },
  { // rose and orange, HTML and CSS
    solid: "#ff3d6e", ring: ["#7a0f33", "#ff3d6e", "#ffd3de", "#ff9a3d"], pipe: ["#85103a", "#8a4a00"], code: "#ffc2d1",
    text: "<section id=\"live\"> ◊ .tile { color: #ff3d6e; } • <video autoplay /> ◊ @media (width > 9px) • </section> ",
  },
  { // sapphire and cyan, SQL
    solid: "#2f7dff", ring: ["#0b2a7a", "#2f7dff", "#d5e6ff", "#00e0ff"], pipe: ["#12389c", "#006a80"], code: "#b5d4ff",
    text: "SELECT * FROM people ► WHERE live = 1 ▲ ORDER BY name ▼ COUNT(*) >= 2 ◄ INSERT INTO room VALUES ($1) ; ",
  },
  { // violet and pink, C++
    solid: "#a04dff", ring: ["#3b0f80", "#a04dff", "#f0dfff", "#ff4fd8"], pipe: ["#4c1296", "#8c0f70"], code: "#e2c6ff",
    text: "std::vector<int> v; § ptr->next = &node; Ω #include <live> ¤ template<class T> ± a << 2 | ~b; µ ",
  },
  { // platinum and teal, binary and hex
    solid: "#c3ced6", ring: ["#3d464d", "#c3ced6", "#ffffff", "#5fd0c5"], pipe: ["#46525b", "#0f625a"], code: "#ffffff",
    text: "0x7F 1011 0010 ░▒▓ 0xC0DE 0110 1101 ▓▒░ 0xBEEF 1000 0111 ■ □ 0x1A 0101 1100 ░▒▓ 0xFACE 0011 ■ □ ",
  },
];

export function tileTheme(index = 0) {
  const theme = THEMES[index % THEMES.length];
  const { solid, ring, pipe, code } = theme;
  const [, , light, accent] = ring;
  return {
    ...theme,
    edgeColors: [solid, accent, light, solid],
    ringColors: [...ring, ring[0]],
    pipeColors: [...pipe, pipe[0]],
    codeColors: [code, accent, light, code],
  };
}

/** The theme as CSS variables for a tile on the page. */
export function themeStyle(index) {
  const { edgeColors, ringColors, pipeColors, codeColors } = tileTheme(index);
  return {
    "--edge": edgeColors.join(", "),
    "--ring": ringColors.join(", "),
    "--pipe-colors": pipeColors.join(", "),
    "--code": codeColors.join(", "),
  };
}
