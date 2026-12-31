import { useEffect, useMemo, useRef } from "react";
import { SoundIcon, SoundOffIcon } from "./Icons.jsx";

const WIDTH = 320;
const percent = (volume) => Math.round(volume * 100);

function VolumeSlider({ label, volume, disabled, onChange }) {
  return (
    <span className="audio-slider">
      <input type="range" min="0" max="100" aria-label={label} value={percent(volume)} disabled={disabled} onChange={(e) => onChange(e.target.value / 100)} />
      <output>{percent(volume)}</output>
    </span>
  );
}

/** What I hear: speaker, mute, silent and volumes. Opens above the toolbar button. */
export default function AudioMenu({ audio, anchorRef, onClose }) {
  const ref = useRef(null);
  const place = useMemo(() => {
    const box = anchorRef.current.getBoundingClientRect();
    const width = Math.min(WIDTH, window.innerWidth - 16);
    const left = Math.min(Math.max(8, box.left + box.width / 2 - width / 2), window.innerWidth - width - 8);
    return { width, left, bottom: window.innerHeight - box.top + 8, maxHeight: Math.max(160, box.top - 16) };
  }, [anchorRef]);
  const controls = () => [...ref.current.querySelectorAll("button:not(:disabled), input:not(:disabled)")];

  useEffect(() => {
    controls()[0]?.focus();
    const onPointerDown = (e) => {
      if (!ref.current.contains(e.target) && !anchorRef.current?.contains(e.target)) onClose();
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("resize", onClose);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("resize", onClose);
    };
  }, []);

  function handleKeyDown(e) {
    if (e.key === "Escape") {
      e.stopPropagation(); // Escape also leaves focus mode
      onClose();
      return anchorRef.current?.focus();
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]; // Left and Right move a slider
    if (!step) return;
    e.preventDefault();
    const list = controls();
    list[(list.indexOf(document.activeElement) + step + list.length) % list.length]?.focus();
  }

  const isBlocked = audio.isSilent || !audio.hasRemote;
  return (
    <div ref={ref} className="audio-menu" style={place} role="dialog" aria-label="Audio controls" onKeyDown={handleKeyDown}>
      <div className="audio-switches">
        <button className={`btn small ${audio.isAllMuted ? "off" : ""}`} type="button" aria-pressed={audio.isAllMuted} aria-keyshortcuts="m" aria-label="Mute all incoming audio, only for you" disabled={isBlocked} onClick={audio.toggleAll}>
          {audio.isAllMuted ? <SoundOffIcon /> : <SoundIcon />}{audio.isAllMuted ? "Unmute all" : "Mute all"} <kbd>M</kbd>
        </button>
        <button className={`btn small ${audio.isSilent ? "off" : ""}`} type="button" aria-pressed={audio.isSilent} aria-keyshortcuts="s" aria-label="Silent mode" disabled={!audio.hasRemote} onClick={audio.toggleSilent}>
          <SoundOffIcon />{audio.isSilent ? "Silent is on" : "Silent"} <kbd>S</kbd>
        </button>
      </div>
      <h2>Volume</h2>
      <VolumeSlider label="Volume of all incoming audio" volume={audio.volume} disabled={isBlocked || audio.isAllMuted} onChange={audio.setVolume} />
      {audio.people.map((p) => (
        <div key={p.id} className="audio-person">
          <span className="person">{p.name}</span>
          <VolumeSlider label={`Volume of ${p.name}`} volume={p.isOff ? 0 : p.volume} disabled={isBlocked || audio.isAllMuted} onChange={(v) => audio.setPersonVolume(p.id, v)} />
          <button className={`btn small ${p.isOff ? "off" : ""}`} type="button" aria-label={`${p.isOff ? "Unmute" : "Mute"} ${p.name}, only for you`} disabled={isBlocked || audio.isAllMuted} onClick={() => audio.togglePerson(p.id, p.name)}>
            {p.isOff ? <SoundOffIcon /> : <SoundIcon />}
          </button>
        </div>
      ))}
      {!audio.hasRemote && <p className="hint">Nobody else is in the call yet.</p>}
      <h2 id="output-title">Speaker</h2>
      {audio.canChooseOutput ? (
        <div role="radiogroup" aria-labelledby="output-title">
          {[{ id: "", name: "System default" }, ...audio.devices].map((d) => (
            <button key={d.id} className="audio-device" type="button" role="radio" aria-checked={audio.outputId === d.id} onClick={() => audio.setOutput(d.id)}>
              <span aria-hidden="true">{audio.outputId === d.id ? "✓" : ""}</span>{d.name}
            </button>
          ))}
        </div>
      ) : (
        <p className="hint">This browser does not let websites choose the speaker. Choose it in your device's sound settings.</p>
      )}
      <p className="hint">These settings change only what you hear.</p>
    </div>
  );
}
