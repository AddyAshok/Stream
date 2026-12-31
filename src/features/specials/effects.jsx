import { useState } from "react";
import { Character, Dancer } from "./Character.jsx";
import css from "./specials.module.css";

const between = (low, high) => low + Math.random() * (high - low);

/** Small symbols that float up around a character. */
function Companions({ symbols, count, isWide }) {
  const [list] = useState(() =>
    Array.from({ length: count }, (_, i) => {
      const side = i % 2 ? 1 : -1;
      return { symbol: symbols[i % symbols.length], style: { left: `${50 + side * between(18, isWide ? 75 : 60)}%`, top: `${between(35, 95)}%`, fontSize: `${between(0.1, 0.17).toFixed(3)}em`, animationDelay: `${Math.round(i * (1500 / count) + between(0, 100))}ms` } };
    }),
  );
  return list.map(({ symbol, style }, i) => <i key={i} className={css.companion} style={style}>{symbol}</i>);
}

/**
 * Rain as a few layers that move as a whole, which costs far less than moving every line. Each layer
 * has a copy of itself behind it, so it goes round without a gap.
 */
function Rain({ box, count, slant, speed }) {
  const [layers] = useState(() => {
    const LAYERS = 4;
    const across = box.height * slant;
    return Array.from({ length: LAYERS }, (_, n) => {
      const length = between(16, 24) + n * 7;
      const lines = Array.from({ length: Math.round(count / LAYERS) }, () => {
        const x = between(0, box.width + across * 2);
        const y = between(0, box.height);
        return `M${x.toFixed(0)} ${y.toFixed(0)}l${(-length * slant).toFixed(1)} ${length}`;
      });
      return { path: lines.join(""), style: { "--across": `${-across}px`, "--down": `${box.height}px`, animationDuration: `${speed * between(0.85, 1.2)}ms` }, across, width: 1.2 + n * 0.35, opacity: 0.4 + n * 0.12 };
    });
  });
  return layers.map(({ path, style, across, width, opacity }, i) => (
    <svg key={i} className={css.rain} style={style} width={box.width + across * 2} height={box.height} fill="none" stroke="#cfe6ff" strokeWidth={width} strokeLinecap="round" opacity={opacity}>
      <path d={path} />
      <path d={path} transform={`translate(${across} ${-box.height})`} />
    </svg>
  ));
}

const FLASHES = [300, 1400];
function Storm({ box, isCalm, isLight }) {
  return (
    <>
      <div className={css.haze} />
      <Rain box={box} count={isCalm ? 32 : isLight ? 72 : 140} slant={0.55} speed={520} />
      {!isCalm && FLASHES.map((delay, i) => (
        <div key={delay}>
          <div className={css.flash} style={{ animationDelay: `${delay}ms` }} />
          <svg className={css.bolt} style={{ animationDelay: `${delay}ms`, left: i ? "56%" : "46%" }} viewBox="0 0 100 200" aria-hidden="true"><path d="M58 0L18 104H46L30 200L84 80H54L78 0Z" fill="#fff7c2" stroke="#ffd24a" strokeWidth="3" strokeLinejoin="round" /></svg>
        </div>
      ))}
    </>
  );
}

/** One special, once on the whole stage. box: the stage on screen. isCalm: reduced motion. isLight: fewer pieces, for phones. */
export function Effect({ special, box, isCalm, isLight }) {
  const { id, kind, emoji, label } = special;
  const small = Math.min(box.width, box.height);
  const place = { left: box.left, top: box.top, width: box.width, height: box.height };
  const sized = (size) => ({ width: size, height: size, fontSize: size });

  if (kind === "storm" || kind === "rain") {
    return (
      <div className={`${css.effect} ${css.weather} ${kind === "storm" ? css.isStorm : css.isRain}`} style={place}>
        {kind === "storm" ? <Storm box={box} isCalm={isCalm} isLight={isLight} /> : <Rain box={box} count={isCalm ? 28 : isLight ? 56 : 110} slant={0} speed={430} />}
      </div>
    );
  }
  if (kind === "dance") {
    const size = Math.max(90, Math.min(260, small * 0.5));
    return (
      <div className={css.effect} style={place}>
        <div className={css.dancer} style={{ ...sized(size), width: size * 0.71 }}>
          <div className={css.sway}><Dancer isGirl={id === "dancegirl"} css={css} /></div>
          <Companions symbols={["🎵", "✨", "🎶"]} count={isCalm ? 4 : isLight ? 6 : 12} isWide />
        </div>
      </div>
    );
  }
  if (kind === "emotion") {
    return (
      <div className={css.effect} style={place}>
        <div className={css.emotion} style={sized(Math.max(90, Math.min(240, small * 0.45)))}>
          <Character emotion={id} />
          <small>{label}</small>
          <Companions symbols={[emoji]} count={isCalm ? 3 : isLight ? 5 : 10} />
        </div>
      </div>
    );
  }
  const isFood = kind === "food";
  const size = Math.max(64, Math.min(isFood ? 150 : 190, small * (isFood ? 0.3 : 0.38)));
  return (
    <div className={css.effect} style={place}>
      <div className={`${css.floating} ${isFood ? css.plate : css.badge}`} style={{ ...sized(size), "--rise": `${-(box.height - size) * 0.7}px` }}>
        <span>{emoji}</span>
        <small>{label}</small>
      </div>
    </div>
  );
}
