import { useState } from "react";
import { BADGE_LIMITS, BADGE_NAME_LENGTH, BADGE_POSITIONS, BADGE_SHAPES, readLogo } from "../lib/channelBadge.js";
import { STR } from "../strings.js";

const T = STR.channelBadge;

/** Host only: the channel badge on the host's screen and in the host's recordings. */
export default function ChannelBadgeSettings({ settings, onChange, isRecording }) {
  const [error, setError] = useState("");

  async function upload(e) {
    const [file] = e.target.files;
    e.target.value = ""; // allows choosing the same file again
    if (!file) return;
    try {
      onChange({ logo: await readLogo(file) });
      setError("");
    } catch {
      setError(STR.previewSettings.thisImageCouldNotBe);
    }
  }

  const slider = (key, label) => (
    <label className="setting">
      {label} {settings[key]}%
      <input type="range" min={BADGE_LIMITS[key][0]} max={BADGE_LIMITS[key][1]} value={settings[key]} onChange={(e) => onChange({ [key]: Number(e.target.value) })} />
    </label>
  );
  const choice = (key, label, values) => (
    <label className="setting">
      {label}
      <select value={settings[key]} onChange={(e) => onChange({ [key]: e.target.value })}>
        {values.map((value) => <option key={value} value={value}>{T.options[value]}</option>)}
      </select>
    </label>
  );
  const color = (key, label) => (
    <label className="setting">
      {label}
      <input className="badge-color" type="color" value={settings[key]} onChange={(e) => onChange({ [key]: e.target.value })} />
    </label>
  );

  return (
    <section className="recording-options badge-settings">
      <h2>{T.title}</h2>
      <p className="hint">{T.onlyYou}</p>
      <label className="check">
        <input type="checkbox" checked={settings.show} disabled={isRecording} onChange={(e) => onChange({ show: e.target.checked })} />
        {T.show}
      </label>
      {isRecording && <p className="hint" role="status">{T.locked}</p>}
      <label className="setting">
        {T.name}
        {/* Also locked: an empty name would hide the badge. */}
        <input type="text" value={settings.name} maxLength={BADGE_NAME_LENGTH} disabled={isRecording} placeholder={T.placeholder} onChange={(e) => onChange({ name: e.target.value })} />
      </label>
      <div className="setting-row">
        <label className={`btn small ${isRecording ? "disabled" : ""}`}>
          {settings.logo ? T.changeLogo : T.addLogo}
          <input className="sr-only" type="file" accept="image/*" disabled={isRecording} onChange={upload} />
        </label>
        {settings.logo && <button className="btn small" type="button" disabled={isRecording} onClick={() => onChange({ logo: "" })}>{T.removeLogo}</button>}
      </div>
      {error && <p className="error-text" role="alert">{error}</p>}
      {choice("position", T.position, BADGE_POSITIONS)}
      {settings.position === "custom" && slider("x", T.across)}
      {settings.position === "custom" && slider("y", T.down)}
      {slider("size", T.size)}
      {slider("opacity", T.opacity)}
      {choice("shape", T.shape, BADGE_SHAPES)}
      <div className="badge-colors">
        {color("background", T.background)}
        {color("color", T.text)}
      </div>
    </section>
  );
}
