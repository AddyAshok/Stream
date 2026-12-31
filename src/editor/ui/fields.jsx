import { useId } from "react";
import { valueAt } from "../engine/time.js";
import { STR } from "../../strings.js";

/** Slider with a number box. keyframe: { on, isAnimated, toggle } adds the diamond button. */
export function Slider({ label, value, min, max, step = 1, unit = "", onChange, keyframe }) {
  const id = useId();
  const shown = Math.round(value * 1000) / 1000;
  return (
    <div className="field">
      <label htmlFor={id}>{label}{unit && ` (${unit})`}</label>
      <div className="field-row">
        <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
        <input type="number" aria-label={STR.fields.number(label)} min={min} max={max} step={step} value={shown} onChange={(e) => e.target.value !== "" && onChange(Math.min(max, Math.max(min, Number(e.target.value))))} />
        {keyframe && (
          <button
            type="button"
            className={`key-button ${keyframe.on ? "on" : ""} ${keyframe.isAnimated ? "animated" : ""}`}
            aria-pressed={keyframe.on}
            aria-label={STR.fields.keyframeAtThePlayhead(keyframe.on ? STR.common.remove : STR.common.add, label)}
            title={STR.fields.keyframe(keyframe.on ? STR.common.remove : STR.common.add)}
            onClick={keyframe.toggle}
          >
            ◆
          </button>
        )}
      </div>
    </div>
  );
}

export function Select({ label, value, options, onChange }) {
  return (
    <label className="field">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((option) => {
          const [id, text] = Array.isArray(option) ? option : [option, option];
          return <option key={id} value={id}>{text}</option>;
        })}
      </select>
    </label>
  );
}

export const Color = ({ label, value, onChange }) => (
  <label className="field color-field">{label}<input type="color" value={value} onChange={(e) => onChange(e.target.value)} /></label>
);
export const Check = ({ label, checked, onChange }) => (
  <label className="check"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />{label}</label>
);
export const Group = ({ title, open = false, children }) => (
  <details className="group" open={open}><summary>{title}</summary><div className="group-body">{children}</div></details>
);

export function FileButton({ label, accept, multiple, onFiles, className = "" }) {
  return (
    <label className={`btn small file-button ${className}`}>
      {label}
      <input
        className="sr-only"
        type="file"
        accept={accept}
        multiple={multiple}
        onChange={(e) => {
          const files = [...e.target.files];
          e.target.value = ""; // allows choosing the same file again
          if (files.length) onFiles(files);
        }}
      />
    </label>
  );
}

/** Value and keyframe state of a property at the playhead. */
export function keyframeState(item, prop, time) {
  const local = time - item.start;
  const frames = item.keyframes[prop] || [];
  return { value: valueAt(item, prop, local), on: frames.some((k) => Math.abs(k.t - local) <= 0.02), isAnimated: frames.length > 0 };
}
