/** The drawn boy: one design for every emotion, made of parts. */
const INK = "#2b2118";
const SKIN = "#f3c19a";
const SICK_SKIN = "#b9d79a";
const line = { fill: "none", stroke: INK, strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round" };

/** [eyes, brow, mouth, extras] */
const LOOKS = {
  happy: ["happy", 0, "smile", "sparkle"], laugh: ["happy", -1, "laugh", "tears"], cry: ["open", -2, "frown", "tears"], angry: ["open", 4, "frown", "anger"],
  sleepy: ["sleep", 0, "flat", "zzz"], thinking: ["side", 0, "wavy"], cool: ["sunglasses", 0, "smirk"], wink: ["wink", 0, "smile", "blush"],
  kiss: ["happy", 0, "o", "hearts"], wow: ["wide", -3, "open"], adore: ["happy", 0, "smile", "hearts"], blush: ["closed", 0, "smile", "blush"],
  sobbing: ["open", -2, "frown", "tears"], scared: ["wide", -4, "open", "sweat"], confused: ["open", -1, "wavy"], sick: ["closed", 0, "wavy", "sweat"],
  nervous: ["side", -2, "flat", "sweat"], starstruck: ["star", 0, "grin", "sparkle"], yawn: ["sleep", 0, "open", "zzz"], smirk: ["open", 0, "smirk"],
  shy: ["side", 0, "smile", "blush"], eyeroll: ["up", 0, "flat"], proud: ["happy", 1, "grin", "sparkle"], rofl: ["happy", -1, "laugh", "tears"],
  thumbsup: ["open", 0, "grin", "sparkle"], thumbsdown: ["open", 3, "frown"], pray: ["closed", 0, "smile", "sparkle"], facepalm: ["closed", 2, "frown", "sweat"],
  devil: ["open", 4, "grin", "horns"], angel: ["happy", 0, "smile", "halo"], sneeze: ["closed", 0, "open"], strong: ["open", 2, "grin", "sparkle"], bored: ["closed", 0, "flat"],
};

const starPath = (x, y, r, points, inner) =>
  `M${Array.from({ length: points * 2 }, (_, i) => {
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const size = i % 2 ? r * inner : r;
    return `${(x + Math.cos(angle) * size).toFixed(1)} ${(y + Math.sin(angle) * size).toFixed(1)}`;
  }).join("L")}Z`;
const heart = (x, y, s) => `M${x} ${y + s}C${x - s * 1.6} ${y - s * 0.2} ${x - s * 0.6} ${y - s * 1.2} ${x} ${y - s * 0.3}C${x + s * 0.6} ${y - s * 1.2} ${x + s * 1.6} ${y - s * 0.2} ${x} ${y + s}Z`;
const drop = (x, y, s) => `M${x} ${y - s}Q${x + s} ${y + s * 0.4} ${x} ${y + s}Q${x - s} ${y + s * 0.4} ${x} ${y - s}Z`;

const both = (draw) => <>{draw(46)}{draw(74)}</>;
const ball = (x, dx, dy) => <g key={x}><circle cx={x} cy="58" r="7.5" fill="#fff" stroke={INK} strokeWidth="2" /><circle cx={x + dx} cy={58 + dy} r="3.4" fill={INK} /></g>;
const dot = (x) => <circle key={x} cx={x} cy="58" r="4" fill={INK} />;
const arc = (x) => <path key={x} d={`M${x - 7} 61Q${x} 51 ${x + 7} 61`} {...line} />;
const EYES = {
  open: () => both(dot),
  wide: () => both((x) => ball(x, 0, 0)),
  happy: () => both(arc),
  closed: () => both((x) => <path key={x} d={`M${x - 7} 59H${x + 7}`} {...line} />),
  sleep: () => both((x) => <path key={x} d={`M${x - 7} 57Q${x} 65 ${x + 7} 57`} {...line} />),
  wink: () => <>{dot(46)}{arc(74)}</>,
  side: () => both((x) => ball(x, 3.6, 0)),
  up: () => both((x) => ball(x, 0, -3.8)),
  sunglasses: () => (
    <>
      <path d="M28 54H92" {...line} />
      <path d="M33 53H57V60Q56 68 45 68Q34 68 33 60ZM63 53H87V60Q86 68 75 68Q64 68 63 60Z" fill="#14181c" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M38 63L45 56M68 63L75 56" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
    </>
  ),
  star: () => both((x) => <path key={x} d={starPath(x, 58, 10, 5, 0.45)} fill="#ffc83d" stroke={INK} strokeWidth="2" strokeLinejoin="round" />),
};
const MOUTHS = {
  smile: <path d="M47 72Q60 85 73 72" {...line} />,
  laugh: <><path d="M44 70H76Q75 88 60 88Q45 88 44 70Z" fill="#6b1f22" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" /><ellipse cx="60" cy="83" rx="8.5" ry="4" fill="#ff8a8a" /></>,
  open: <ellipse cx="60" cy="78" rx="7.5" ry="8.5" fill="#6b1f22" stroke={INK} strokeWidth="2.5" />,
  o: <circle cx="60" cy="76" r="4" fill="#6b1f22" stroke={INK} strokeWidth="2.5" />,
  frown: <path d="M49 81Q60 70 71 81" {...line} />,
  flat: <path d="M50 77H70" {...line} />,
  wavy: <path d="M46 77Q50.5 71 55 77T64 77T73 77" {...line} />,
  smirk: <path d="M50 77Q64 81 73 71" {...line} />,
  grin: <><path d="M44 71H76Q74 86 60 86Q46 86 44 71Z" fill="#fff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" /><path d="M46 77.5H74M53 71V85M60 71V86M67 71V85" stroke={INK} strokeWidth="1" opacity="0.45" /></>,
};
const water = { fill: "#5cc8ff", stroke: "#1f86c4", strokeWidth: 1.5 };
const EXTRAS = {
  blush: <><ellipse cx="37" cy="69" rx="6.5" ry="4" fill="#ff7a8a" opacity="0.6" /><ellipse cx="83" cy="69" rx="6.5" ry="4" fill="#ff7a8a" opacity="0.6" /></>,
  tears: <><path d={drop(36, 71, 7)} {...water} /><path d={drop(84, 71, 7)} {...water} /><path d={drop(32, 86, 5)} {...water} /><path d={drop(88, 86, 5)} {...water} /></>,
  sweat: <path d={drop(91, 38, 8)} {...water} />,
  zzz: <path d="M88 30H98L88 42H98M100 14H108L100 24H108" {...line} stroke="#5b8def" />,
  anger: <path d="M94 12V17Q94 20 91 20H86M102 12V17Q102 20 105 20H110M94 36V31Q94 28 91 28H86M102 36V31Q102 28 105 28H110" fill="none" stroke="#e5322d" strokeWidth="3" strokeLinecap="round" />,
  sparkle: <><path d={starPath(100, 24, 10, 4, 0.3)} fill="#ffc83d" /><path d={starPath(18, 34, 7, 4, 0.3)} fill="#ffc83d" /><path d={starPath(108, 44, 5, 4, 0.3)} fill="#ffe9a8" /></>,
  hearts: <><path d={heart(101, 24, 8)} fill="#ff4f7b" /><path d={heart(18, 32, 6)} fill="#ff4f7b" /><path d={heart(108, 46, 4)} fill="#ff8fab" /></>,
  horns: <path d="M34 30Q26 18 32 6Q38 16 48 20ZM86 30Q94 18 88 6Q82 16 72 20Z" fill="#e5322d" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />,
  halo: <ellipse cx="60" cy="9" rx="22" ry="5.5" fill="none" stroke="#ffd24a" strokeWidth="4" />,
};
const BOY_HAIR = "M25 54Q21 18 60 17Q99 18 95 54Q90 41 79 36Q68 43 51 34Q37 38 25 54Z";
const GIRL_HAIR = "M25 54Q21 18 60 17Q99 18 95 54Q89 38 62 32Q34 38 25 54Z";

function Head({ look, isSick, isGirl }) {
  const [eyes, brow, mouth, extra] = look;
  const skin = isSick ? SICK_SKIN : SKIN;
  return (
    <>
      {isGirl && <path d="M22 50Q18 14 60 14Q102 14 98 50L103 96Q92 102 84 94H36Q28 102 17 96Z" fill="#4a2c1a" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />}
      <circle cx="25" cy="60" r="7" fill={skin} stroke={INK} strokeWidth="2.5" />
      <circle cx="95" cy="60" r="7" fill={skin} stroke={INK} strokeWidth="2.5" />
      <circle cx="60" cy="58" r="35" fill={skin} stroke={INK} strokeWidth="2.5" />
      <path d={isGirl ? GIRL_HAIR : BOY_HAIR} fill={isGirl ? "#4a2c1a" : "#2a1d16"} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      {/* Above 0 the inner ends go down (angry), below 0 they go up (worried). */}
      <g {...line} transform={`translate(0 ${Math.min(0, brow)})`}>
        <path d="M39 46H53" transform={`rotate(${brow * 6} 46 46)`} />
        <path d="M67 46H81" transform={`rotate(${-brow * 6} 74 46)`} />
      </g>
      {EYES[eyes]()}
      {MOUTHS[mouth]}
      {EXTRAS[extra]}
    </>
  );
}

export function Character({ emotion }) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <path d="M16 121Q18 92 60 90Q102 92 104 121Z" fill="#2f7dff" stroke={INK} strokeWidth="2.5" />
      <Head look={LOOKS[emotion]} isSick={emotion === "sick"} />
    </svg>
  );
}

/** The same head on a body with moving arms and legs; css has the class names of the movements. */
export function Dancer({ isGirl, css }) {
  const limb = { fill: "none", strokeWidth: 9, strokeLinecap: "round", strokeLinejoin: "round" };
  return (
    <svg viewBox="0 0 120 170" aria-hidden="true">
      <g className={css.legLeft}><path d="M52 118L46 142L48 160" {...limb} stroke={isGirl ? SKIN : "#27364a"} /><path d="M50 162H38" {...limb} stroke="#fff" strokeWidth="8" /></g>
      <g className={css.legRight}><path d="M68 118L74 142L72 160" {...limb} stroke={isGirl ? SKIN : "#27364a"} /><path d="M70 162H82" {...limb} stroke="#fff" strokeWidth="8" /></g>
      <g className={css.armLeft}><path d="M44 86L26 98L18 82" {...limb} stroke={SKIN} strokeWidth="8" /></g>
      <g className={css.armRight}><path d="M76 86L94 76L102 58" {...limb} stroke={SKIN} strokeWidth="8" /></g>
      {isGirl
        ? <path d="M46 78H74L88 126Q60 136 32 126Z" fill="#ff4fa0" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        : <path d="M42 78H78L74 122H46Z" fill="#2f7dff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />}
      <g className={css.head}><g transform="translate(18 4) scale(0.7)"><Head look={["happy", 0, "laugh", "blush"]} isGirl={isGirl} /></g></g>
    </svg>
  );
}
