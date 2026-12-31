import { SoundIcon, SoundOffIcon } from "./Icons.jsx";

/** Turns one person's sound on or off, only for me. */
export default function SoundButton({ name, isOff, onClick }) {
  const label = `Turn ${isOff ? "on" : "off"} the sound of ${name}, only for you`;
  return (
    <button className={`btn small ${isOff ? "off" : ""}`} type="button" aria-label={label} title={label} onClick={onClick}>
      {isOff ? <SoundOffIcon /> : <SoundIcon />}
      <span>{isOff ? "Sound off" : "Sound on"}</span>
    </button>
  );
}
