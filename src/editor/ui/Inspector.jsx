import { Check, Color, FileButton, Group, Select, Slider, keyframeState } from "./fields.jsx";
import { curveTable } from "../engine/grade.js";
import { itemsOn, patchItem, patchItems, removeKeyframe, setKeyframe, setSpeed, setValue, timeWords } from "../engine/model.js";
import { CAPTION_STYLES, FILTERS, FONTS, NEUTRAL_COLOR, SHAPES, TEXT_ANIMATIONS, TRANSITIONS } from "../engine/presets.js";
import { captionLook } from "../engine/captions.js";
import { clamp, sourceLength } from "../engine/time.js";
import { STR } from "../../strings.js";

const RAMPS = [["constant", STR.inspector.constant], ["in", STR.inspector.speedUp], ["out", STR.inspector.slowDown], ["dip", STR.inspector.slowInTheMiddle], ["peak", STR.inspector.fastInTheMiddle], ["custom", STR.inspector.customRamp]];
const RAMP_POINTS = { in: [0.5, 0.75, 1, 1.75, 2.5], out: [2.5, 1.75, 1, 0.75, 0.5], dip: [1.5, 1, 0.4, 1, 1.5], peak: [0.7, 1.5, 3, 1.5, 0.7] };

function SpeedGroup({ item, project, edit }) {
  const isRamp = item.speed.length > 1;
  const match = isRamp ? Object.keys(RAMP_POINTS).find((k) => RAMP_POINTS[k].join() === item.speed.join()) || "custom" : "constant";
  const change = (speed, key) => edit((p) => setSpeed(p, item.id, speed), key);
  return (
    <Group title={STR.inspector.speed}>
      <Select label={STR.inspector.type} value={match} options={RAMPS} onChange={(type) => change(type === "constant" ? [1] : RAMP_POINTS[type] || [...(isRamp ? item.speed : [1, 1.2, 1.5, 1.2, 1])])} />
      {isRamp
        ? item.speed.map((v, i) => <Slider key={i} label={STR.inspector.point(i + 1)} unit="x" value={v} min={0.1} max={8} step={0.05} onChange={(n) => change(item.speed.with(i, n), `ramp-${item.id}-${i}`)} />)
        : <Slider label={STR.inspector.speed} unit="x" value={item.speed[0]} min={0.1} max={8} step={0.05} onChange={(n) => change([n], `speed-${item.id}`)} />}
      <Check label={STR.inspector.playBackwards} checked={item.reverse} onChange={(reverse) => edit((p) => patchItem(p, item.id, { reverse }))} />
      <Check label={STR.inspector.keepTheVoicePitch} checked={item.keepPitch} onChange={(keepPitch) => edit((p) => patchItem(p, item.id, { keepPitch }))} />
      <p className="hint">{item.duration.toFixed(1)} {STR.inspector.sOnTheTimeline} {sourceLength(item).toFixed(1)} {STR.inspector.sOfTheOriginal}</p>
    </Group>
  );
}

function CurvePicture({ curves }) {
  const line = (points) => curveTable(points).filter((_, i) => i % 5 === 0).map((v, i) => `${i * 5},${255 - v}`).join(" ");
  return (
    <svg className="curve" viewBox="0 0 255 255" role="img" aria-label={STR.inspector.colorCurves}>
      <line x1="0" y1="255" x2="255" y2="0" />
      {[["master", "#fff"], ["red", "#ff6b6b"], ["green", "#51cf66"], ["blue", "#74a7ff"]].map(([k, color]) => <polyline key={k} points={line(curves[k])} stroke={color} />)}
    </svg>
  );
}

function ColorGroup({ item, edit, luts, onLut }) {
  const { color } = item;
  const set = (patch, key) => edit((p) => patchItem(p, item.id, { color: { ...color, ...patch } }), key);
  const apply = (name) => {
    const preset = FILTERS.find(([n]) => n === name)[1];
    set({ ...NEUTRAL_COLOR, ...preset, curves: { ...NEUTRAL_COLOR.curves, ...preset.curves }, lutId: color.lutId, lutMix: color.lutMix });
  };
  return (
    <Group title={STR.inspector.filtersAndColor}>
      <div className="chips" role="group" aria-label={STR.inspector.filters}>{FILTERS.map(([name]) => <button key={name} type="button" className="btn small" onClick={() => apply(name)}>{name}</button>)}</div>
      {["brightness", "contrast", "saturation", "temperature", "tint"].map((k) => (
        <Slider key={k} label={k[0].toUpperCase() + k.slice(1)} value={color[k]} min={-100} max={100} onChange={(v) => set({ [k]: v }, `${k}-${item.id}`)} />
      ))}
      <Slider label={STR.inspector.vignette} value={color.vignette} min={0} max={100} onChange={(v) => set({ vignette: v }, `vignette-${item.id}`)} />
      <Group title={STR.inspector.curves}>
        <CurvePicture curves={color.curves} />
        {["master", "red", "green", "blue"].map((channel) => (
          <Group key={channel} title={channel[0].toUpperCase() + channel.slice(1)} open={channel === "master"}>
            {[STR.inspector.blacks, STR.inspector.shadows, STR.inspector.midtones, STR.inspector.highlights, STR.inspector.whites].map((label, i) => (
              <Slider key={label} label={label} value={color.curves[channel][i]} min={-40} max={40} onChange={(v) => set({ curves: { ...color.curves, [channel]: color.curves[channel].with(i, v) } }, `curve-${channel}-${i}-${item.id}`)} />
            ))}
          </Group>
        ))}
      </Group>
      <Select label="LUT" value={color.lutId} options={[["", STR.common.none], ...luts.map((l) => [l.id, l.name])]} onChange={(lutId) => set({ lutId })} />
      <FileButton label={STR.inspector.addACubeLut} accept=".cube" onFiles={async ([file]) => { const lut = await onLut(file); if (lut) set({ lutId: lut.id }); }} />
      {color.lutId && <Slider label="LUT strength" value={color.lutMix} min={0} max={100} onChange={(v) => set({ lutMix: v }, `lutmix-${item.id}`)} />}
    </Group>
  );
}

function BackgroundGroup({ item, edit, set, onCutOut }) {
  const { chroma, backdrop } = item;
  const setChroma = (patch, key) => edit((p) => patchItem(p, item.id, { chroma: { ...chroma, ...patch } }), key);
  const setBackdrop = (patch, key) => edit((p) => patchItem(p, item.id, { backdrop: { ...backdrop, ...patch } }), key);
  return (
    <Group title={STR.inspector.greenScreenAndBackground}>
      <Check label={STR.inspector.removeAColoredBackgroundGreen} checked={chroma.on} onChange={(on) => setChroma({ on })} />
      {chroma.on && (
        <>
          <Color label={STR.inspector.colorToRemove} value={chroma.color} onChange={(color) => setChroma({ color }, `key-${item.id}`)} />
          <Slider label={STR.inspector.amount} value={chroma.similarity} min={1} max={100} onChange={(v) => setChroma({ similarity: v }, `sim-${item.id}`)} />
          <Slider label={STR.inspector.softEdge} value={chroma.smooth} min={0} max={60} onChange={(v) => setChroma({ smooth: v }, `smooth-${item.id}`)} />
        </>
      )}
      {item.type === "video" && !backdrop.maskId && (
        <>
          <button className="btn small" type="button" onClick={() => onCutOut(item)}>{STR.inspector.findThePersonInThis}</button>
          <p className="hint">{STR.inspector.neededForBackgroundBlurOr}</p>
        </>
      )}
      {backdrop.maskId && (
        <Select label={STR.common.background} value={backdrop.mode} options={[["none", STR.inspector.original], ["blur", STR.common.blur], ["color", STR.inspector.plainColor], ["remove", STR.common.remove]]} onChange={(mode) => setBackdrop({ mode })} />
      )}
      {backdrop.mode === "blur" && <Slider label={STR.common.blur} value={backdrop.blur} min={5} max={100} onChange={(v) => setBackdrop({ blur: v }, `bblur-${item.id}`)} />}
      {backdrop.mode === "color" && <Color label={STR.common.backgroundColor} value={backdrop.color} onChange={(color) => setBackdrop({ color }, `bcolor-${item.id}`)} />}
    </Group>
  );
}

function FrameGroup({ item, edit, set, onTrackFace }) {
  return (
    <Group title={STR.inspector.cropFlipAndReframe}>
      <Select label={STR.inspector.fitInTheFrame} value={item.fit} options={[["blur", STR.inspector.showAllBlurredSides], ["contain", STR.inspector.showAllPlainSides], ["cover", STR.inspector.fillTheFrame]]} onChange={(fit) => set({ fit })} />
      {["left", "right", "top", "bottom"].map((side) => (
        <Slider key={side} label={STR.inspector.crop(side)} unit="%" value={item.crop[side]} min={0} max={48} onChange={(v) => edit((p) => patchItem(p, item.id, { crop: { ...item.crop, [side]: v } }), `crop-${side}-${item.id}`)} />
      ))}
      <Check label={STR.inspector.flipLeftToRight} checked={item.flipX} onChange={(flipX) => set({ flipX })} />
      <Check label={STR.inspector.flipTopToBottom} checked={item.flipY} onChange={(flipY) => set({ flipY })} />
      <button className="btn small" type="button" onClick={() => edit((p) => setValue(p, item.id, "rotation", ((item.rotation + 90 + 180) % 360) - 180, item.start))}>{STR.inspector.rotate90}</button>
      {item.type === "video" && (
        <>
          <button className="btn small" type="button" onClick={() => onTrackFace(item)}>{item.faceTrack ? STR.inspector.trackTheFaceAgain : STR.inspector.smartCropFollowTheFace}</button>
          {item.faceTrack && <button className="btn small" type="button" onClick={() => set({ faceTrack: null })}>{STR.inspector.stopFollowingTheFace}</button>}
        </>
      )}
    </Group>
  );
}

function TextGroup({ item, project, edit, set }) {
  const change = (key, value) => set({ [key]: value }, `${key}-${item.id}`);
  return (
    <>
      <label className="field">
        {STR.common.text}
        <textarea rows="3" value={item.text} onChange={(e) => set({ text: e.target.value, ...(item.words ? { words: timeWords(e.target.value, item.duration) } : {}) }, `text-${item.id}`)} />
      </label>
      {item.isCaption && (
        <>
          <Select label={STR.inspector.captionStyle} value="" options={[["", STR.inspector.chooseAStyle], ...CAPTION_STYLES.map(([n]) => [n, n])]} onChange={(style) => style && set(captionLook(style))} />
          <button
            className="btn small"
            type="button"
            onClick={() => {
              const keys = ["font", "size", "color", "highlight", "weight", "italic", "uppercase", "outlineWidth", "outlineColor", "shadow", "shadowColor", "box", "boxColor", "animIn", "animOut", "animTime", "x", "y", "w"];
              edit((p) => patchItems(p, (i) => i.isCaption, Object.fromEntries(keys.map((k) => [k, item[k]]))));
            }}
          >
            {STR.inspector.useThisLookForAll}
          </button>
        </>
      )}
      <Group title={STR.inspector.textStyle} open>
        <Select label={STR.common.font} value={item.font} options={FONTS} onChange={(font) => set({ font })} />
        <Slider label={STR.common.size} value={Math.round(item.size * 1000) / 10} min={1} max={30} step={0.5} onChange={(v) => change("size", v / 100)} />
        <Color label={STR.inspector.color} value={item.color} onChange={(v) => change("color", v)} />
        <Select label={STR.inspector.align} value={item.align} options={[["left", STR.inspector.left], ["center", STR.inspector.center], ["right", STR.inspector.right]]} onChange={(align) => set({ align })} />
        <Check label={STR.inspector.bold} checked={item.weight === "bold"} onChange={(on) => set({ weight: on ? "bold" : "normal" })} />
        <Check label={STR.inspector.italic} checked={item.italic} onChange={(italic) => set({ italic })} />
        <Check label={STR.inspector.allCapitals} checked={item.uppercase} onChange={(uppercase) => set({ uppercase })} />
        <Slider label={STR.inspector.outline} value={item.outlineWidth} min={0} max={30} onChange={(v) => change("outlineWidth", v)} />
        <Color label={STR.common.outlineColor} value={item.outlineColor} onChange={(v) => change("outlineColor", v)} />
        <Slider label={STR.inspector.shadow} value={item.shadow} min={0} max={100} onChange={(v) => change("shadow", v)} />
        <Color label={STR.inspector.shadowColor} value={item.shadowColor} onChange={(v) => change("shadowColor", v)} />
        <Slider label={STR.inspector.backgroundBox} unit="%" value={item.box} min={0} max={100} onChange={(v) => change("box", v)} />
        <Color label={STR.common.boxColor} value={item.boxColor} onChange={(v) => change("boxColor", v)} />
        {item.words && (
          <>
            <Check label={STR.inspector.highlightEachSpokenWord} checked={Boolean(item.highlight)} onChange={(on) => set({ highlight: on ? "#ffe14d" : "" })} />
            {item.highlight && <Color label={STR.inspector.highlightColor} value={item.highlight} onChange={(v) => change("highlight", v)} />}
          </>
        )}
      </Group>
      <Group title={STR.inspector.textAnimation}>
        <Select label={STR.inspector.appear} value={item.animIn} options={TEXT_ANIMATIONS} onChange={(animIn) => set({ animIn })} />
        <Select label={STR.inspector.disappear} value={item.animOut} options={TEXT_ANIMATIONS.filter(([id]) => id !== "typewriter" && id !== "words")} onChange={(animOut) => set({ animOut })} />
        <Slider label={STR.inspector.animationTime} unit="s" value={item.animTime} min={0.1} max={2} step={0.05} onChange={(v) => change("animTime", v)} />
      </Group>
    </>
  );
}

/** Settings of the selected clip. */
export default function Inspector({ item, project, time, edit, media, onLut, onCutOut, onTrackFace }) {
  if (!item) return <p className="hint panel-pad">{STR.inspector.selectAClipOnThe}</p>;
  const set = (patch, key) => edit((p) => patchItem(p, item.id, patch), key);
  const at = clamp(time, item.start, item.start + item.duration);
  const animated = (prop, label, min, max, step, factor = 1, unit = "") => {
    const state = keyframeState(item, prop, at);
    return (
      <Slider
        key={prop} label={label} unit={unit} min={min} max={max} step={step} value={state.value * factor}
        onChange={(v) => edit((p) => setValue(p, item.id, prop, v / factor, at), `${prop}-${item.id}`)}
        keyframe={{ ...state, toggle: () => edit((p) => (state.on ? removeKeyframe(p, item.id, prop, at) : setKeyframe(p, item.id, prop, state.value, at))) }}
      />
    );
  };
  const isSeen = item.type !== "audio";
  const isPicture = item.type === "video" || item.type === "image";
  const hasSound = (item.type === "video" || item.type === "audio") && media.find((m) => m.id === item.mediaId)?.hasAudio;
  const isFirst = itemsOn(project, item.trackId)[0]?.id === item.id;
  return (
    <div className="inspector" key={item.id}>
      {item.type === "text" && <TextGroup item={item} project={project} edit={edit} set={set} />}
      {item.type === "shape" && (
        <>
          <Select label={STR.inspector.shape} value={item.shape} options={SHAPES} onChange={(shape) => set({ shape })} />
          <Color label={STR.inspector.color} value={item.fill} onChange={(fill) => set({ fill }, `fill-${item.id}`)} />
        </>
      )}
      {isSeen && (
        <Group title={STR.inspector.positionAndMotion} open>
          {animated("x", STR.inspector.leftToRight, 0, 100, 0.5, 100, "%")}
          {animated("y", STR.inspector.topToBottom, 0, 100, 0.5, 100, "%")}
          {animated("scale", STR.inspector.scale, 5, 400, 1, 100, "%")}
          {animated("rotation", STR.inspector.rotation, -180, 180, 1, 1, "°")}
          {animated("opacity", STR.inspector.opacity, 0, 100, 1, 100, "%")}
          {item.type !== "text" && <Slider label={STR.inspector.width} unit="%" value={item.w * 100} min={2} max={100} onChange={(v) => set({ w: v / 100 }, `w-${item.id}`)} />}
          {item.type !== "text" && <Slider label={STR.inspector.height} unit="%" value={item.h * 100} min={2} max={100} onChange={(v) => set({ h: v / 100 }, `h-${item.id}`)} />}
          {item.type !== "text" && <Slider label={STR.inspector.roundCorners} unit="%" value={item.radius} min={0} max={50} onChange={(v) => set({ radius: v }, `radius-${item.id}`)} />}
          <p className="hint">{STR.inspector.moveThePlayheadPressThen}</p>
        </Group>
      )}
      {isPicture && <FrameGroup item={item} edit={edit} set={set} onTrackFace={onTrackFace} />}
      {(item.type === "video" || item.type === "audio") && !item.loop && <SpeedGroup item={item} project={project} edit={edit} />}
      {hasSound && (
        <Group title={STR.common.sound} open={item.type === "audio"}>
          {animated("volume", STR.common.volume, 0, 200, 1, 100, "%")}
          <Slider label={STR.inspector.fadeIn} unit="s" value={item.fadeIn} min={0} max={Math.min(10, item.duration)} step={0.1} onChange={(v) => set({ fadeIn: v }, `fin-${item.id}`)} />
          <Slider label={STR.inspector.fadeOut} unit="s" value={item.fadeOut} min={0} max={Math.min(10, item.duration)} step={0.1} onChange={(v) => set({ fadeOut: v }, `fout-${item.id}`)} />
          <Slider label={STR.inspector.noiseReduction} unit="%" value={item.denoise} min={0} max={100} step={5} onChange={(v) => set({ denoise: v }, `noise-${item.id}`)} />
          <Check label={STR.inspector.thisIsBackgroundMusic} checked={item.isMusic} onChange={(isMusic) => set({ isMusic, duck: isMusic ? 60 : 0 })} />
          {item.isMusic && <Slider label={STR.inspector.lowerTheMusicUnderSpeech} unit="%" value={item.duck} min={0} max={100} onChange={(v) => set({ duck: v }, `duck-${item.id}`)} />}
          {item.isMusic && <Check label={STR.inspector.repeatTheMusic} checked={item.loop} onChange={(loop) => set({ loop })} />}
        </Group>
      )}
      {isPicture && <ColorGroup item={item} edit={edit} luts={media.filter((m) => m.kind === "lut")} onLut={onLut} />}
      {isPicture && <BackgroundGroup item={item} edit={edit} set={set} onCutOut={onCutOut} />}
      {isSeen && (
        <Group title={STR.inspector.transitionAtTheStart}>
          <Select label={STR.inspector.transition} value={item.transition.type} options={TRANSITIONS} onChange={(type) => set({ transition: { ...item.transition, type } })} />
          <Slider label={STR.inspector.length} unit="s" value={item.transition.duration} min={0.1} max={3} step={0.1} onChange={(duration) => set({ transition: { ...item.transition, duration } }, `tr-${item.id}`)} />
          <p className="hint">{isFirst ? STR.inspector.thisIsTheFirstClip : STR.inspector.worksWithTheClipRight}</p>
        </Group>
      )}
    </div>
  );
}
