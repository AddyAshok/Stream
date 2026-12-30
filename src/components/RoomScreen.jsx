import { useEffect, useRef, useState } from "react";
import Controls from "./Controls.jsx";
import InviteBar from "./InviteBar.jsx";
import PeoplePanel from "./PeoplePanel.jsx";
import RequestBar from "./RequestBar.jsx";
import Sidebar from "./Sidebar.jsx";
import Stage from "./Stage.jsx";
import { overlayFor } from "./StatusOverlay.jsx";
import TopBar from "./TopBar.jsx";
import { useCallTimer } from "../hooks/useCallTimer.js";
import { useLeaveWarning } from "../hooks/useLeaveWarning.js";
import { useLocalMedia } from "../hooks/useLocalMedia.js";
import { useMeeting } from "../hooks/useMeeting.js";
import { useRecorder } from "../hooks/useRecorder.js";
import { useScreenShare } from "../hooks/useScreenShare.js";
import { useViewMode } from "../hooks/useViewMode.js";
import { buildTiles } from "../lib/buildTiles.js";
import { inviteLink } from "../lib/utils.js";

/** Top bar ka status. "outside" = meeting chal rahi ho sakti hai, par ye user andar nahi hai. */
function pillStatus({ isHost, phase, reason, status }) {
  if (phase === "connecting") return "connecting";
  if (phase === "closed") return ["ended", "left", "lost"].includes(reason) ? "ended" : "outside";
  if (["denied", "requested", "rejected"].includes(phase)) return "outside";
  return isHost || phase !== "offline" ? status : "waiting";
}

function stageNote({ isHost, phase, status }) {
  if (phase === "reconnecting") return "The interviewer lost connection. Reconnecting...";
  if (isHost && status === "waiting") return "The meeting has not started yet. Invite participants, then press Start Meeting.";
  if (!isHost && phase === "lobby") {
    return status === "ongoing" ? "Joining the meeting..." : "You will join automatically when the interviewer starts the meeting.";
  }
  return "";
}

/** Hooks ko jodta hai aur layout banata hai; asli kaam hooks aur chhote components mein hai. */
export default function RoomScreen({ roomId, isHost, token, name, onToken }) {
  const [messages, setMessages] = useState([]);
  const [notice, setNotice] = useState("");
  const nextId = useRef(0);
  const roomRef = useRef(null);
  const view = useViewMode({ roomRef, onError: setNotice });

  const addMessage = (message) =>
    setMessages((list) => [...list, { ...message, id: nextId.current++ }]);

  const meeting = useMeeting({
    roomId,
    isHost,
    token,
    name,
    getOutgoingStream: () => screen.getOutgoingStream(),
    onChat: addMessage,
    onToken,
  });
  const { actions, phase, status } = meeting;
  const isInside = ["lobby", "joined", "reconnecting"].includes(phase);
  const isEnded = phase === "closed" || status === "ended";
  const isLive = isInside && status === "ongoing" && meeting.members.length > 0;

  // Participant ka camera tabhi chalu hota hai jab interviewer uska invite maan le.
  const media = useLocalMedia({
    enabled: isHost ? !isEnded : isInside,
    hostMuted: Boolean(meeting.members.find((m) => m.id === meeting.selfId)?.hostMuted),
  });
  const screen = useScreenShare({
    cameraStream: media.stream,
    replaceVideoTrack: actions.replaceVideoTrack,
    isEnded: !media.stream,
    onError: setNotice,
  });
  const videoOn = media.camOn || Boolean(screen.screenStream);
  const tiles = buildTiles({ meeting, isHost, name, media, screenStream: screen.screenStream, videoOn });

  const recorder = useRecorder({
    tiles,
    audioTracks: tiles.filter((t) => t.audioTrack && !t.hostMuted).map((t) => t.audioTrack),
    isLive,
    onChange: actions.setRecording,
    onError: setNotice,
  });
  const seconds = useCallTimer(meeting.startedAt, isLive);
  useLeaveWarning(isLive || recorder.recording);

  // Apne mic/camera ki haalat interviewer ko bhejo; wahan se sabko milti hai.
  const isReady = Boolean(media.stream);
  useEffect(() => {
    actions.setMedia({ ready: isReady, mic: media.micOn, video: videoOn });
  }, [actions, isReady, media.micOn, videoOn]);

  // Meeting khatam ya chhodi: recording save karo, screen share band karo, UI wapas lao.
  useEffect(() => {
    if (!isEnded) return;
    recorder.stop();
    screen.stop();
    view.exitFocus();
  }, [isEnded, recorder.stop, screen.stop]);

  function sendChat(text) {
    actions.sendChat(text);
    addMessage({ text, name, mine: true, time: new Date().toISOString() });
  }

  async function copyInvite(invite) {
    const link = inviteLink(roomId, invite.token);
    try {
      await navigator.clipboard.writeText(link);
      setNotice(`Invite link for ${invite.name} copied. Send it only to them.`);
    } catch {
      setNotice(`Could not copy the link. Send this link to ${invite.name}: ${link}`);
    }
  }

  const overlay = overlayFor({ isHost, phase, reason: meeting.reason, status, mediaError: media.error });

  return (
    <div className={`room ${view.focus ? "focus" : ""}`} ref={roomRef}>
      <TopBar
        isHost={isHost}
        status={pillStatus({ isHost, phase, reason: meeting.reason, status })}
        count={isLive ? meeting.members.length : 0}
        seconds={seconds}
        isRecording={meeting.recording}
      />
      {isHost && !isEnded && <InviteBar onInvite={actions.invite} onCopy={copyInvite} />}
      <RequestBar requests={meeting.requests} onApprove={actions.approve} onReject={actions.reject} />
      {!isHost && meeting.recording && <p className="banner" role="alert">This interview is being recorded</p>}
      {notice && (
        <p className="banner notice-bar" role="alert">
          <span>{notice}</span> <button className="btn small" type="button" onClick={() => setNotice("")}>OK</button>
        </p>
      )}
      <div className="room-body">
        <Stage
          tiles={tiles}
          spotlight={isLive && meeting.spotlight}
          note={overlay ? "" : stageNote({ isHost, phase, status })}
          overlay={overlay}
          onRequest={actions.requestAccess}
          onHostMute={isHost ? actions.setHostMuted : null}
        />
        <Sidebar
          isHost={isHost}
          roomId={roomId}
          messages={messages}
          canSend={phase === "joined" && isLive}
          onSend={sendChat}
          count={isLive ? meeting.members.length : 0}
          people={
            <PeoplePanel
              isHost={isHost}
              selfId={meeting.selfId}
              members={isLive ? meeting.members : []}
              invites={meeting.invites}
              ended={isEnded}
              onCopy={copyInvite}
              onRevoke={actions.revoke}
            />
          }
        />
      </div>
      <Controls isHost={isHost} meeting={meeting} media={media} screen={screen} recorder={recorder} view={view} isLive={isLive} canLeave={isInside} />
    </div>
  );
}
