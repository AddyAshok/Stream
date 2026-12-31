import { useEffect, useMemo, useRef } from "react";
import { isPhoneLayout, usePhoneLayout } from "../features/mobile/useScreen.js";
import { SoundIcon, SoundOffIcon } from "./Icons.jsx";
import { STR } from "../strings.js";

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
  const isSheet = usePhoneLayout();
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
    const width = window.innerWidth;
    const onResize = () => (!isPhoneLayout() || window.innerWidth !== width) && onClose();
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("resize", onResize);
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
    <div ref={ref} className="audio-menu sheet" style={place} role="dialog" aria-label={STR.common.audio} onKeyDown={handleKeyDown}>
      {isSheet && <header className="sheet-header"><h2>{STR.common.audio}</h2><button className="btn small" type="button" aria-label="Close audio" onClick={onClose}>X</button></header>}
      <div className="audio-switches">
        <button className={`btn small ${audio.isAllMuted ? "off" : ""}`} type="button" aria-pressed={audio.isAllMuted} aria-keyshortcuts="m" aria-label={STR.audioMenu.muteAllIncomingAudioOnly} disabled={isBlocked} onClick={audio.toggleAll}>
          {audio.isAllMuted ? <SoundOffIcon /> : <SoundIcon />}{audio.isAllMuted ? STR.audioMenu.unmuteAll : STR.audioMenu.muteAll} <kbd>M</kbd>
        </button>
        <button className={`btn small ${audio.isSilent ? "off" : ""}`} type="button" aria-pressed={audio.isSilent} aria-keyshortcuts="s" aria-label={STR.audioMenu.silentMode} disabled={!audio.hasRemote} onClick={audio.toggleSilent}>
          <SoundOffIcon />{audio.isSilent ? STR.common.silentIsOn : STR.audioMenu.silent} <kbd>S</kbd>
        </button>
      </div>
      <h2>{STR.common.volume}</h2>
      <VolumeSlider label={STR.audioMenu.volumeOfAllIncomingAudio} volume={audio.volume} disabled={isBlocked || audio.isAllMuted} onChange={audio.setVolume} />
      {audio.people.map((p) => (
        <div key={p.id} className="audio-person">
          <span className="person">{p.name}</span>
          <VolumeSlider label={STR.audioMenu.volumeOf(p.name)} volume={p.isOff ? 0 : p.volume} disabled={isBlocked || audio.isAllMuted} onChange={(v) => audio.setPersonVolume(p.id, v)} />
          <button className={`btn small ${p.isOff ? "off" : ""}`} type="button" aria-label={STR.common.onlyForYou(p.isOff ? STR.common.unmute : STR.common.mute, p.name)} disabled={isBlocked || audio.isAllMuted} onClick={() => audio.togglePerson(p.id, p.name)}>
            {p.isOff ? <SoundOffIcon /> : <SoundIcon />}
          </button>
        </div>
      ))}
      {!audio.hasRemote && <p className="hint">{STR.audioMenu.nobodyElseIsInThe}</p>}
      <h2 id="output-title">{STR.audioMenu.speaker}</h2>
      {audio.canChooseOutput ? (
        <div role="radiogroup" aria-labelledby="output-title">
          {[{ id: "", name: STR.audioMenu.systemDefault }, ...audio.devices].map((d) => (
            <button key={d.id} className="audio-device" type="button" role="radio" aria-checked={audio.outputId === d.id} onClick={() => audio.setOutput(d.id)}>
              <span aria-hidden="true">{audio.outputId === d.id ? "✓" : ""}</span>{d.name}
            </button>
          ))}
        </div>
      ) : (
        <p className="hint">{STR.audioMenu.thisBrowserDoesNotLet}</p>
      )}
      <p className="hint">{STR.audioMenu.theseSettingsChangeOnlyWhat}</p>
    </div>
  );
}
