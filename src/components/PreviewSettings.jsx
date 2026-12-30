import { useState } from "react";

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

/** Changes apply to both previews, and to recordings that are already running, at once. */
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
        options={[["own", "Phone's own choice (16:9)"], ["blur", "Blur"], ["letterbox", "Letterbox"], ["crop", "Crop"]]}
        onChange={(phoneFit) => onChange({ phoneFit })}
      />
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
