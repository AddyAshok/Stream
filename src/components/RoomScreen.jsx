import { useEffect, useRef, useState } from "react";
import AudioMenu from "./AudioMenu.jsx";
import CallEnded from "./CallEnded.jsx";
import CaptureBar from "./CaptureBar.jsx";
import Controls from "./Controls.jsx";
import HintBar from "./HintBar.jsx";
import InviteBar from "./InviteBar.jsx";
import PeoplePanel from "./PeoplePanel.jsx";
import { PhoneShareBar, PhoneShareDialog } from "./PhoneShare.jsx";
import PreviewModal from "./PreviewModal.jsx";
import RecordingOptions from "./RecordingOptions.jsx";
import RequestBar from "./RequestBar.jsx";
import Sidebar from "./Sidebar.jsx";
import Stage from "./Stage.jsx";
import { overlayFor } from "./StatusOverlay.jsx";
import TopBar from "./TopBar.jsx";
import { useCallAudio } from "../hooks/useCallAudio.js";
import { useCallTimer } from "../hooks/useCallTimer.js";
import { useCaptureBox } from "../hooks/useCaptureBox.js";
import { useKeepPlaying } from "../hooks/useKeepPlaying.js";
import { useLandscape } from "../hooks/useLandscape.js";
import { useLeaveWarning } from "../hooks/useLeaveWarning.js";
import { mediaMessage } from "../hooks/useLocalMedia.js";
import { useMeeting } from "../hooks/useMeeting.js";
import { usePhoneFit } from "../hooks/usePhoneFit.js";
import { useRecorder } from "../hooks/useRecorder.js";
import { useScreenShare } from "../hooks/useScreenShare.js";
import { useSlowVideos } from "../hooks/useSlowVideos.js";
import { useSpotlight } from "../hooks/useSpotlight.js";
import { useStudio } from "../hooks/useStudio.js";
import { useStageHeight } from "../hooks/useStageHeight.js";
import { useViewMode } from "../hooks/useViewMode.js";
import { buildPlaceholders, buildScreenTile, buildTiles } from "../lib/buildTiles.js";
import { canCaptureScreen, deviceType } from "../lib/device.js";
import { inviteLink } from "../lib/utils.js";

/** Top bar ka status. "outside" = meeting chal rahi ho sakti hai, par ye user andar nahi hai. */
function pillStatus({ isHost, phase, reason, status }) {
  if (phase === "connecting") return "connecting";
  if (phase === "closed") return ["ended", "left", "lost"].includes(reason) ? "ended" : "outside";
  if (["denied", "requested", "rejected", "failed"].includes(phase)) return "outside";
  return isHost || phase !== "offline" ? status : "waiting";
}

function stageNote({ isHost, phase, status, isSharing, problem }) {
  if (isHost && phase === "connecting" && problem) {
    return problem === "unavailable-id"
      ? "This room is still open in another tab, or was just refreshed. Close other tabs with it; trying again..."
      : "Could not reach the connection server. Check your internet; trying again...";
  }
  if (phase === "reconnecting") return "The interviewer lost connection. Reconnecting...";
  if (isHost && status === "waiting") return "The meeting has not started yet. Invite participants, then press Start Meeting.";
  if (!isHost && phase === "lobby") {
    return status === "ongoing" ? "Joining the meeting..." : "The host has not started the interview yet. You will join automatically when the host starts.";
  }
  return isSharing ? "You are sharing your screen" : "";
}

/** Hooks ko jodta hai aur layout banata hai; asli kaam hooks aur chhote components mein hai. */
export default function RoomScreen({ roomId, isHost, token, name, media, onToken, onRejoin }) {
  const [messages, setMessages] = useState([]);
  const [notice, setNotice] = useState("");
  const [recordOptions, setRecordOptions] = useState({ quality: "1080", reelLimit: 90, followSpotlight: false });
  const [fit, setFit] = usePhoneFit();
  const landscape = useLandscape();
  const nextId = useRef(0);
  const roomRef = useRef(null);
  const stageRef = useRef(null);
  useStageHeight(roomRef);

  const addMessage = (message) =>
    setMessages((list) => [...list, { ...message, id: nextId.current++ }]);

  const meeting = useMeeting({
    roomId,
    isHost,
    token,
    name,
    getOutgoingStream: () => new MediaStream([media.audioTrack, media.videoTrack]),
    onChat: addMessage,
    onToken,
  });
  const { actions, phase, status } = meeting;
  const isInside = ["lobby", "joined", "reconnecting"].includes(phase);
  const isEnded = phase === "closed" || status === "ended";
  const isActive = isHost ? !isEnded : isInside; // allowed to be here
  const isLive = isInside && status === "ongoing" && meeting.members.length > 0;

  // A participant answered the permission question in Lobby.jsx, before connecting.
  const isHostMuted = Boolean(meeting.members.find((m) => m.id === meeting.selfId)?.hostMuted);
  useEffect(() => media.setHostMuted(isHostMuted), [isHostMuted]);
  useEffect(() => {
    if (isEnded) media.stop();
    else if (isHost) media.start();
  }, [isEnded, isHost]);
  const mediaText = mediaMessage(media.problems, true);
  useEffect(() => {
    if (mediaText) setNotice(mediaText);
  }, [media.problems, mediaText]);
  const canShare = isLive && Boolean(media.stream) && !meeting.presenterId;
  const [isShareOpen, setIsShareOpen] = useState(false); // phones: what to share
  const screen = useScreenShare({ canShare, onError: setNotice });
  const spotlight = useSpotlight(roomId, meeting.presenterId);

  const people = buildTiles({ meeting, isHost, name, media, fit, landscape });
  const screenTile = buildScreenTile({ meeting, localScreen: screen.screenStream });
  const hasSpotlight = people.length > 1 && people.some((t) => t.id === spotlight.spotlightId);

  // The reel always includes the screen, and ignores my spotlight unless I ask for it.
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const studio = useStudio({
    people,
    screenTile,
    largeId: recordOptions.followSpotlight && hasSpotlight ? spotlight.spotlightId : "",
    spotlightId: hasSpotlight ? spotlight.spotlightId : "",
    isReady: isHost && isLive,
    isActive: isPreviewOpen || isRecording,
  });
  const heard = screenTile ? [screenTile, ...people] : people;
  const audio = useCallAudio({ tiles: heard, isActive, onError: setNotice });
  const [isAudioOpen, setIsAudioOpen] = useState(false);
  const audioButtonRef = useRef(null);
  const soundOf = (list) => list.filter((t) => t.audioTrack && !t.hostMuted).map((t) => t.audioTrack);
  const recorder = useRecorder({
    getStage: () => stageRef.current,
    draw: studio.draw,
    quality: recordOptions.quality,
    reelLimit: recordOptions.reelLimit,
    audioTracks: soundOf(heard),
    ownTracks: soundOf(heard.filter((t) => t.isLocal)),
    hasOwnVolumes: audio.isChanged,
    isLive,
    onChange: (kind) => {
      setIsRecording(Boolean(kind));
      actions.setRecording(kind);
    },
    onSlow: () => setNotice("Recording slow ho sakti hai. Ek format band karein."),
    onError: setNotice,
  });
  const { capture } = recorder;
  const isCapturing = Boolean(capture);
  const view = useViewMode({ roomRef, forceFocus: isCapturing, onError: setNotice });
  const captureBox = useCaptureBox(isCapturing);
  useKeepPlaying(roomRef, recorder.recording);
  const slowNames = useSlowVideos({ people, getDecodedFrames: actions.getDecodedFrames, enabled: isHost && isLive });

  // The presenter does not see their own screen, which could mirror itself endlessly. The 16:9
  // recording films this page, so there it has to be visible.
  const tiles = screenTile && (!screenTile.isLocal || isCapturing) ? [screenTile, ...people] : people;
  const mainId = hasSpotlight ? spotlight.spotlightId : tiles.find((t) => t.isScreen)?.id;
  const seconds = useCallTimer(meeting.startedAt, isLive);
  useLeaveWarning(isLive || recorder.recording);

  // Apne mic/camera ki haalat interviewer ko bhejo; wahan se sabko milti hai.
  const isReady = Boolean(media.stream);
  useEffect(() => {
    actions.setMedia({ ready: isReady, mic: media.micOn, video: media.camOn, screen: Boolean(screen.screenStream) });
  }, [actions, isReady, media.micOn, media.camOn, screen.screenStream]);
  useEffect(() => {
    actions.setFit(fit);
  }, [actions, fit]);
  useEffect(() => {
    actions.setLandscape(landscape);
  }, [actions, landscape]);
  useEffect(() => {
    actions.replaceTrack(media.audioTrack);
  }, [actions, media.audioTrack]);
  useEffect(() => {
    actions.replaceTrack(media.videoTrack);
  }, [actions, media.videoTrack]);
  useEffect(() => {
    actions.setScreen(screen.screenStream);
  }, [actions, screen.screenStream]);

  // Two people pressed Share at once: the interviewer's session picked the other one.
  const lostShare = Boolean(screen.screenStream && screenTile && !screenTile.isLocal);
  useEffect(() => {
    if (!lostShare) return;
    screen.stop();
    setNotice(`${screenTile.name} is already sharing. You can share when they stop.`);
  }, [lostShare]);

  // Meeting khatam ya chhodi: recording save karo, screen share band karo, UI wapas lao.
  useEffect(() => {
    if (isActive) return;
    recorder.stopAll();
    setIsPreviewOpen(false);
    setIsShareOpen(false);
    screen.stop();
    view.exitFocus();
  }, [isActive, recorder.stopAll, screen.stop]);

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

  const overlay = overlayFor({ isHost, phase, reason: meeting.reason, status, problem: meeting.problem, attempt: meeting.attempt, onRequest: actions.requestAccess, onRetry: actions.retry, onRejoin });

  const showCallEnded = isHost && status === "ended";

  return (
    <div className={`room ${view.focus ? "focus" : ""} ${isCapturing ? "capturing" : ""}`} ref={roomRef}>
      <TopBar
        isHost={isHost}
        status={pillStatus({ isHost, phase, reason: meeting.reason, status })}
        count={isLive ? meeting.members.length : 0}
        seconds={seconds}
        isRecording={meeting.recording}
      />
      {deviceType() === "mobile" && !landscape && (
        <HintBar storageKey="rotate-hint-closed">Phone ko sideways karein for best view.</HintBar>
      )}
      {isLive && !canCaptureScreen() && deviceType() !== "mobile" && (
        <HintBar storageKey="share-hint-closed">Is browser par screen share support nahi hai. Chrome ya Edge desktop par try karein.</HintBar>
      )}
      {isHost && !isEnded && <InviteBar onInvite={actions.invite} onCopy={copyInvite} />}
      {capture && <CaptureBar capture={capture} recorder={recorder} isHidden={!capture.isClean && view.toolbarIdle} />}
      {slowNames.map((slowName) => <p key={slowName} className="banner slow-video" role="status">{slowName} ki video slow hai.</p>)}
      <RequestBar requests={meeting.requests} onApprove={actions.approve} onReject={actions.reject} />
      {!isHost && meeting.recording && <p className="banner" role="alert">This interview is being recorded</p>}
      {notice && (
        <p className="banner notice-bar" role="alert">
          <span>{notice}</span> <button className="btn small" type="button" onClick={() => setNotice("")}>OK</button>
        </p>
      )}
      {screen.fileShare && <PhoneShareBar share={screen.fileShare} isPlaying={screen.isPlaying} onStop={screen.stop} />}
      <div className="room-body">
        <Stage
          stageRef={stageRef}
          captureBox={captureBox}
          tiles={tiles}
          mainId={mainId}
          note={overlay ? "" : stageNote({ isHost, phase, status, isSharing: screenTile?.isLocal, problem: meeting.problem })}
          overlay={showCallEnded ? null : overlay}
          audio={audio}
          onSpotlight={spotlight.toggle}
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
            >
              <RecordingOptions
                options={recordOptions}
                onChange={(patch) => setRecordOptions((old) => ({ ...old, ...patch }))}
                isRecording={recorder.recording || recorder.starting}
              />
            </PeoplePanel>
          }
        />
      </div>
      {showCallEnded && <CallEnded roomId={roomId} isRecorderBusy={recorder.recording} />}
      <p className="sr-only" aria-live="polite">{audio.message}</p>
      <Controls audio={audio} audioButtonRef={audioButtonRef} isAudioOpen={isAudioOpen} onAudio={() => setIsAudioOpen((open) => !open)} isHost={isHost} meeting={meeting} media={media} screen={screen} recorder={recorder} view={view} isLive={isLive} canShare={canShare} canLeave={isInside} landscape={landscape} fit={fit} onFit={setFit} onPreview={() => setIsPreviewOpen(true)} onPhoneShare={() => setIsShareOpen(true)} />
      {isAudioOpen && isActive && !isCapturing && <AudioMenu audio={audio} anchorRef={audioButtonRef} onClose={() => setIsAudioOpen(false)} />}
      {isShareOpen && canShare && <PhoneShareDialog screen={screen} onClose={() => setIsShareOpen(false)} />}
      {isPreviewOpen && (
        <PreviewModal studio={studio} placeholders={buildPlaceholders(meeting)} onClose={() => setIsPreviewOpen(false)} />
      )}
    </div>
  );
}
