import { useState } from "react";
import { FRAME_SIZE } from "../config.js";

const COLORS = [
  { name: "Navy", value: "#14213d" },
  { name: "Green", value: "#1b4332" },
  { name: "Purple", value: "#3c1361" },
];

function Choice({ label, value, options, onChange }) {
  return (
    <label className="setting">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
      </select>
    </label>
  );
}

/** Size of the frames: a preset, the slider, or a typed percentage. */
function FrameSizeSetting({ size, onChange }) {
  const { min, max, presets } = FRAME_SIZE;
  const [typed, setTyped] = useState(null); // text while typing, so "7" on the way to "75" is not changed

  function type(text) {
    setTyped(text);
    const value = Math.round(Number(text));
    if (value >= min && value <= max) onChange(value);
  }

  function finish() {
    if (typed) onChange(Math.min(max, Math.max(min, Math.round(Number(typed)))));
    setTyped(null);
  }

  return (
    <fieldset className="setting">
      <legend>Frame size ({min}% to {max}%)</legend>
      <div className="setting-row">
        {presets.map(([name, value]) => (
          <button
            key={name}
            type="button"
            className={`btn small ${size === value ? "active" : ""}`}
            aria-pressed={size === value}
            onClick={() => onChange(value)}
          >
            {name}
          </button>
        ))}
        <input
          className="percent-input"
          type="number"
          inputMode="numeric"
          aria-label="Frame size in percent"
          min={min}
          max={max}
          value={typed ?? size}
          onChange={(e) => type(e.target.value)}
          onBlur={finish}
          onKeyDown={(e) => e.key === "Enter" && finish()}
        />
        <span className="percent-sign">%</span>
      </div>
      <input type="range" aria-label="Frame size" min={min} max={max} value={size} onChange={(e) => onChange(Number(e.target.value))} />
    </fieldset>
  );
}

function BackgroundSetting({ background, onChange }) {
  const [error, setError] = useState("");

  async function upload(e) {
    const [file] = e.target.files;
    e.target.value = ""; // allows choosing the same file again
    if (!file) return;
    try {
      onChange({ color: "", image: await createImageBitmap(file) });
      setError("");
    } catch {
      setError("This image could not be opened. Try a JPG or PNG.");
    }
  }

  const button = (name, value) => (
    <button
      key={name}
      type="button"
      className={`btn small ${!background.image && background.color === value ? "active" : ""}`}
      aria-pressed={!background.image && background.color === value}
      onClick={() => onChange({ color: value, image: null })}
    >
      <span className="swatch" style={{ background: value || "#000" }} />{name}
    </button>
  );
  return (
    <fieldset className="setting">
      <legend>Background</legend>
      <div className="setting-row">
        {button("None", "")}
        {COLORS.map((c) => button(c.name, c.value))}
        <label className={`btn small ${background.image ? "active" : ""}`}>
          {background.image ? "Change image" : "Upload image"}
          <input className="sr-only" type="file" accept="image/*" onChange={upload} />
        </label>
      </div>
      {error && <p className="error-text" role="alert">{error}</p>}
    </fieldset>
  );
}

/** Look of the 9:16 reel. Changes also apply at once to a reel that is already recording. */
export default function PreviewSettings({ settings, onChange }) {
  return (
    <div className="preview-settings">
      <Choice
        label="Layout"
        value={settings.layout}
        options={[["equal", "Equal"], ["speaker", "Active speaker"]]}
        onChange={(layout) => onChange({ layout })}
      />
      <Choice
        label="Phone tiles"
        value={settings.phoneFit}
        options={[["blur", "Blur"], ["letterbox", "Letterbox"], ["crop", "Crop"]]}
        onChange={(phoneFit) => onChange({ phoneFit })}
      />
      <FrameSizeSetting size={settings.frameSize} onChange={(frameSize) => onChange({ frameSize })} />
      <BackgroundSetting background={settings.background} onChange={(background) => onChange({ background })} />
      <label className="setting">
        Tile transparency: {settings.transparency}%
        <input type="range" min="0" max="100" value={settings.transparency} onChange={(e) => onChange({ transparency: Number(e.target.value) })} />
      </label>
      <label className="check">
        <input type="checkbox" checked={settings.badges} onChange={(e) => onChange({ badges: e.target.checked })} />
        Name badges
      </label>
    </div>
  );
}
