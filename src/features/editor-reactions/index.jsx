import ExportOptions from "./ExportOptions.jsx";
import Guard from "./Guard.jsx";
import ReactionsOverlay from "./ReactionsOverlay.jsx";
import ReactionsPanel from "./ReactionsPanel.jsx";
import ReactionsTrack from "./ReactionsTrack.jsx";
import css from "./reactions.module.css";

export { useReactions, useReactionSounds } from "./useReactions.js";

/** The parts that the editor places. Each has its own guard, so a fault here never stops the editor. */
const failed = (reactions) => () => reactions.setMessage("A part of the reactions could not be shown. The rest of the editor is not affected.");

/** Right side of the editor: the clip settings as before, and the Reactions tab. */
export function RightTabs({ reactions, onOpen, clipSettings, ...rest }) {
  const tab = (isOn, label, onClick) => <button type="button" role="tab" aria-selected={isOn} onClick={onClick}>{label}</button>;
  return (
    <>
      <div className={`panel-tabs ${css.tabs}`} role="tablist" aria-label="Clip settings and reactions">
        {tab(!reactions.isOpen, "Clip settings", reactions.close)}
        {tab(reactions.isOpen, "Reactions", onOpen)}
      </div>
      <div className="panel-body" role="tabpanel">
        {reactions.isOpen ? <Guard isPanel><ReactionsPanel reactions={reactions} {...rest} /></Guard> : clipSettings}
      </div>
    </>
  );
}
export const PreviewReactions = ({ reactions, time }) => <Guard onFail={failed(reactions)}><ReactionsOverlay list={reactions.list} time={time} /></Guard>;
export const TimelineReactions = (props) => <Guard onFail={failed(props.reactions)}><ReactionsTrack {...props} /></Guard>;
export const ExportReactions = ({ reactions }) => <Guard><ExportOptions reactions={reactions} /></Guard>;
