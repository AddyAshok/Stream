import { useEffect, useState } from "react";
import { joinDetails, recentLog } from "../lib/joinLog.js";
import { copyText } from "../lib/utils.js";
import { STR } from "../strings.js";

const REFRESH_MS = 1000;
const startsOpen = new URLSearchParams(window.location.search).get("debug") === "1";

/** Opened with Shift+D or ?debug=1 in the address. */
export function useDebugPanel() {
  const [isOpen, setIsOpen] = useState(startsOpen);
  useEffect(() => {
    function onKeyDown(e) {
      const isTyping = e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
      if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === "d" && !isTyping) setIsOpen((open) => !open);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  return [isOpen, () => setIsOpen(false)];
}

function rowFor(member, link, old, audio) {
  const video = document.querySelector(`.tile[data-id="${CSS.escape(member.id)}"] .tile-video`);
  const isMicOn = member.mic && !member.hostMuted;
  const isGrowing = (key) => (old ? (link?.[key] || 0) > (old[key] || 0) : null);
  const picture = !member.video ? STR.debugPanel.cameraOff : !video?.srcObject ? "NOT RECEIVED" : video.paused ? "PAUSED" : isGrowing("frames") === false ? "FROZEN" : "playing";
  const sound = !isMicOn ? STR.debugPanel.micOff : !video?.srcObject ? "NOT RECEIVED" : audio.isOff(member.id) || audio.isAllMuted || audio.isSilent ? STR.debugPanel.mutedByMe : audio.needsTap ? STR.debugPanel.blockedTapThePage : isGrowing("audioBytes") === false ? "NO DATA" : "playing";
  return { id: member.id, name: member.name, mic: isMicOn ? "on" : member.hostMuted ? STR.debugPanel.offByInterviewer : "off", camera: member.video ? "on" : "off", path: link?.path || "none", picture, sound };
}

/** Live state of everyone else, to find where something goes wrong. Problems are in capitals. */
export default function DebugPanel({ meeting, audio, onClose }) {
  const [rows, setRows] = useState([]);
  const [lines, setLines] = useState([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let isGone = false;
    let before = {};
    const others = meeting.members.filter((m) => m.id !== meeting.selfId);
    async function refresh() {
      const links = (await meeting.actions.getLinks()) || {};
      if (isGone) return;
      setRows(others.map((m) => rowFor(m, links[m.id], before[m.id], audio)));
      setLines(recentLog(10));
      before = links;
    }
    refresh();
    const id = setInterval(refresh, REFRESH_MS);
    return () => {
      isGone = true;
      clearInterval(id);
    };
  }, [meeting.members, meeting.selfId, audio.isAllMuted, audio.isSilent, audio.needsTap]);

  const copy = async () => setCopied(await copyText(`${JSON.stringify(rows, null, 1)}\n${joinDetails()}`));
  const flag = (text) => (/[A-Z]{4}/.test(text) ? "problem" : "");
  return (
    <section className="debug-panel" aria-label={STR.debugPanel.debugPanel}>
      <header>
        <strong>{STR.debugPanel.debug}</strong> <span>{STR.debugPanel.me} {meeting.phase}</span>
        <button className="btn small" type="button" onClick={copy}>{copied ? STR.debugPanel.copied : STR.debugPanel.copy}</button>
        <button className="btn small" type="button" aria-label={STR.debugPanel.closeDebugPanel} onClick={onClose}>X</button>
      </header>
      <table>
        <thead><tr><th>{STR.debugPanel.name}</th><th>{STR.common.mic}</th><th>{STR.common.camera}</th><th>{STR.debugPanel.connection}</th><th>{STR.common.video}</th><th>{STR.common.sound}</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}><td>{r.name}</td><td>{r.mic}</td><td>{r.camera}</td><td className={r.path === "none" ? "problem" : ""}>{r.path}</td><td className={flag(r.picture)}>{r.picture}</td><td className={flag(r.sound)}>{r.sound}</td></tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p>{STR.debugPanel.nobodyElseIsHere}</p>}
      <pre>{lines.join("\n")}</pre>
    </section>
  );
}
