import { useEffect, useLayoutEffect, useRef, useState } from "react";
import AudioMenu from "./AudioMenu.jsx";
import CallEnded from "./CallEnded.jsx";
import CaptureBar from "./CaptureBar.jsx";
import ChannelBadgeSettings from "./ChannelBadgeSettings.jsx";
import DebugPanel, { useDebugPanel } from "./DebugPanel.jsx";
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
import ChatModes from "../features/reactions/ChatModes.jsx";
import SpecialEffects from "../features/specials/SpecialEffects.jsx";
import SpecialsButton from "../features/specials/SpecialsButton.jsx";
import { startAr } from "../features/ar/engine.js";
import { startLooks } from "../features/looks/engine.js";
import BackgroundPanel from "../features/backgrounds/BackgroundPanel.jsx";
import { startBackground } from "../features/backgrounds/engine.js";
import FiltersPanel from "../features/filters/FiltersPanel.jsx";
import { useFilterPaused } from "../features/filters/FilterView.jsx";
import { useBackgroundBlur } from "../features/filters/useBackgroundBlur.js";
import InviteControl from "../features/invites/InviteControl.jsx";
import HiddenTiles from "../features/layout/HiddenTiles.jsx";
import LayoutPanel from "../features/layout/LayoutPanel.jsx";
import RecordingNotice from "../features/layout/RecordingNotice.jsx";
import TileMenu from "../features/layout/TileMenu.jsx";
import { useLayout } from "../features/layout/useLayout.js";
import { drawRecordedChat } from "../features/reactions/chatDrawing.js";
import { isEmojiMessage } from "../features/reactions/reactions.js";
import { useCallAudio } from "../hooks/useCallAudio.js";
import { useCallTimer } from "../hooks/useCallTimer.js";
import { useChannelBadge } from "../hooks/useChannelBadge.js";
import { useCaptureBox } from "../hooks/useCaptureBox.js";
import { useKeepPlaying } from "../hooks/useKeepPlaying.js";
import { useLandscape } from "../hooks/useLandscape.js";
import { useLeaveWarning } from "../hooks/useLeaveWarning.js";
import MicHelp from "../features/mobile/MicHelp.jsx";
import { usePhoneLayout, useTouchLayout } from "../features/mobile/useScreen.js";
import { mediaMessage } from "../hooks/useLocalMedia.js";
import { useMemberLog } from "../hooks/useMemberLog.js";
import { useMeeting } from "../hooks/useMeeting.js";
import { usePhoneFit } from "../hooks/usePhoneFit.js";
import { useRecorder } from "../hooks/useRecorder.js";
import { useRotateTip } from "../hooks/useRotateTip.js";
import { useScreenShare } from "../hooks/useScreenShare.js";
import { useSlowVideos } from "../hooks/useSlowVideos.js";
import { useSpotlight } from "../hooks/useSpotlight.js";
import { useVideoEffect } from "../hooks/useVideoEffect.js";
import { useStudio } from "../hooks/useStudio.js";
import { useStageHeight } from "../hooks/useStageHeight.js";
import { useViewMode } from "../hooks/useViewMode.js";
import { buildPlaceholders, buildScreenTiles, buildTiles } from "../lib/buildTiles.js";
import { canShareWholeScreen, deviceType } from "../lib/device.js";
import { inviteLink } from "../lib/utils.js";
import { STR } from "../strings.js";

const AR_PAUSED = "AR filter paused to keep the video smooth.";
const BACKGROUND_PAUSED = "Background paused to keep the video smooth.";
const FILTER_PAUSED = "Filter paused to keep the video smooth.";

/** Status in the top bar. "outside" = the meeting may be running, but this user is not in it. */
function pillStatus({ isHost, phase, reason, status }) {
  if (phase === "connecting") return "connecting";
  if (phase === "closed") return ["ended", "left", "lost"].includes(reason) ? "ended" : "outside";
  if (["denied", "requested", "rejected", "failed"].includes(phase)) return "outside";
  return isHost || phase !== "offline" ? status : "waiting";
}

function stageNote({ isHost, phase, status, problem }) {
  if (isHost && phase === "connecting" && problem) {
    return problem === "unavailable-id"
      ? STR.roomScreen.thisRoomIsStillOpen
      : STR.roomScreen.couldNotReachTheConnection;
  }
  if (phase === "reconnecting") return STR.roomScreen.connectionLostReconnecting;
  if (isHost && status === "waiting") return STR.roomScreen.theMeetingHasNotStarted;
  if (!isHost && phase === "lobby") {
    return status === "ongoing" ? STR.roomScreen.joiningTheMeeting : STR.roomScreen.theHostHasNotStarted;
  }
  return "";
}

/** Connects the hooks and builds the layout; the real work is in the hooks and small components. */
export default function RoomScreen({ roomId, isHost, token, name, media: devices, onToken, onRejoin }) {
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

  const latestMedia = useRef(devices);
  const meeting = useMeeting({
    roomId,
    isHost,
    token,
    name,
    getOutgoingStream: () => new MediaStream([latestMedia.current.audioTrack, latestMedia.current.videoTrack]),
    onChat: addMessage,
    onToken,
  });
  const { actions, phase, status } = meeting;
  // My mic and camera. Another background, the filter "Blur background", looks and an AR filter are in the video before it is sent.
  const { filter: ownFilter = "", ar: ownAr = "", background: ownBackground = "" } = meeting.members.find((m) => m.id === meeting.selfId) || {};
  const withBackground = useVideoEffect({
    media: devices,
    name: "Background",
    order: 1,
    settings: ownBackground,
    start: startBackground,
    onStop: (reason) => {
      actions.setBackground("");
      setNotice(reason === "slow" ? BACKGROUND_PAUSED : "The background could not start. Your normal camera is on.");
    },
  });
  const withBlur = useBackgroundBlur({
    media: withBackground,
    isOn: ownFilter === "blur" && devices.camOn && !ownBackground,
    onStop: () => {
      actions.setFilter("");
      setNotice(FILTER_PAUSED);
    },
  });
  const { chosen: chosenLooks, isHeld: isLooksHeld, tints } = meeting.lookAccess;
  const myLooks = Object.values(chosenLooks).filter(Boolean);
  const withLooks = useVideoEffect({
    media: withBlur,
    name: "Looks",
    order: 3,
    settings: myLooks.length && !isLooksHeld ? { looks: myLooks, tints } : null,
    start: startLooks,
    onStop: (reason) => {
      const { enhance, natural } = chosenLooks;
      if (enhance) actions.setLook("enhance", "");
      if (natural) actions.setLook("natural", "");
      const what = enhance && natural ? "Enhancement and Natural pack" : natural ? "Natural pack" : "Enhancement";
      setNotice(reason === "slow" ? `${what} paused to keep the video smooth.` : `${what} could not start. Your normal camera is on.`);
    },
  });
  const { chosen: chosenAr, isHeld: isArHeld } = meeting.arAccess;
  const media = useVideoEffect({
    media: withLooks,
    name: "AR filter",
    order: 2,
    settings: ownAr ? chosenAr : null,
    start: startAr,
    onStop: (reason) => {
      actions.setAr("");
      setNotice(reason === "slow" ? AR_PAUSED : "The AR filter could not start. Your normal camera is on.");
    },
  });
  latestMedia.current = media;
  const isFilterPaused = useFilterPaused();
  useEffect(() => {
    if (isFilterPaused) setNotice(FILTER_PAUSED);
  }, [isFilterPaused]);
  useMemberLog(meeting);
  const [isDebugOpen, closeDebug] = useDebugPanel();
  const isInside = ["lobby", "joined", "reconnecting"].includes(phase);
  const isEnded = phase === "closed" || status === "ended";
  const isActive = isHost ? !isEnded : isInside; // allowed to be here
  const isLive = isInside && status === "ongoing" && meeting.members.length > 0;

  const rotateTip = useRotateTip(isLive);

  const isHostMuted = Boolean(meeting.members.find((m) => m.id === meeting.selfId)?.hostMuted);
  useEffect(() => media.setHostMuted(isHostMuted), [isHostMuted]);
  useEffect(() => {
    if (isEnded) media.stop();
    else if (isHost) media.skip(); // no permission question until a button is pressed; participants come from Lobby.jsx
  }, [isEnded, isHost]);
  const mediaText = mediaMessage(media.problems, true);
  // Phones and tablets: the mic button itself opens the steps to fix a mic problem.
  const isTouch = useTouchLayout();
  const isPhoneView = usePhoneLayout();
  const [isMicHelpOpen, setIsMicHelpOpen] = useState(false);
  const isFirstProblem = useRef(true); // one from before joining was already explained there
  const micProblem = media.problems.mic;
  useEffect(() => {
    if (isTouch) setIsMicHelpOpen(Boolean(micProblem) && !isFirstProblem.current);
    if (mediaText && !(isTouch && micProblem && !media.problems.cam)) setNotice(mediaText);
    isFirstProblem.current = false;
  }, [media.problems, mediaText]);
  const [isSheetOpen, setIsSheetOpen] = useState(false); // phones: chat, people and notes
  const [askedMode, setAskedMode] = useState(null); // phones: { mode } from the React or Chat button
  const [unread, setUnread] = useState(0);
  const [isInviting, setIsInviting] = useState(false); // phones: the row to invite someone, during the call
  const openChat = (mode) => () => {
    setAskedMode({ mode });
    setIsSheetOpen(true);
  };
  const canShare = isLive && Boolean(media.stream);
  const [isShareOpen, setIsShareOpen] = useState(false); // phones: what to share
  const screen = useScreenShare({ canShare, onError: setNotice });
  const spotlight = useSpotlight(roomId, meeting.members.map((m) => m.screen).filter(Boolean).join());

  const people = buildTiles({ meeting, isHost, name, media, fit, landscape, isMirrored: media.isMirrored });
  const screenTiles = buildScreenTiles({ meeting, localScreen: screen.screenStream });
  const hasSpotlight = people.length > 1 && people.some((t) => t.id === spotlight.spotlightId);

  // The reel always includes the screen, and ignores my spotlight unless I ask for it.
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false); // 16:9: my screen is what gets recorded
  const heard = [...screenTiles, ...people];
  const layout = useLayout({ roomId, isHost, tiles: heard, room: meeting.layout, actions, isCapturing, isGrid: !hasSpotlight && !screenTiles.length });
  const [filtersAnchor, setFiltersAnchor] = useState(null); // the button, while the filters are open
  const { canUse: canFilter, settings: filterSettings } = meeting.filterAccess;
  const hasFilters = isLive && phase === "joined" && canFilter;
  useEffect(() => {
    if (!hasFilters) setFiltersAnchor(null);
  }, [hasFilters]);
  const [backgroundAnchor, setBackgroundAnchor] = useState(null); // the same for backgrounds
  const { canUse: canBackground, chosen: chosenBackground, isHeld: isBackgroundHeld, settings: backgroundSettings } = meeting.backgroundAccess;
  const hasBackgrounds = isLive && phase === "joined" && canBackground;
  useEffect(() => {
    if (!hasBackgrounds) setBackgroundAnchor(null);
  }, [hasBackgrounds]);
  const isMineHeld = isBackgroundHeld && Boolean(chosenBackground);
  useEffect(() => {
    if (isMineHeld) setNotice("Backgrounds are off during this recording. Your real background is visible.");
  }, [isMineHeld]);
  const isMyArHeld = isArHeld && Boolean(chosenAr);
  useEffect(() => {
    if (isMyArHeld) setNotice("AR filters are off during this recording.");
  }, [isMyArHeld]);
  const isMyLookHeld = isLooksHeld && myLooks.length > 0;
  useEffect(() => {
    if (isMyLookHeld) setNotice("Enhance and Natural filters are off during this recording.");
  }, [isMyLookHeld]);
  const [popup, setPopup] = useState(null); // { anchor, tile }: a tile's menu, or without tile the layout panel
  const channel = useChannelBadge(roomId, isHost); // only on the host's screen and recordings; never sent
  const isChatRecorded = Boolean(meeting.reactions.settings?.chatInRecording); // the host's choice, normally off
  const studio = useStudio({
    hasFilters: filterSettings?.inRecording !== false,
    chat: isChatRecorded ? messages : null,
    recorded: layout.recorded,
    badge: channel.badge?.isExample ? null : channel.badge,
    people,
    screenTiles,
    largeId: recordOptions.followSpotlight && hasSpotlight ? spotlight.spotlightId : "",
    spotlightId: hasSpotlight ? spotlight.spotlightId : "",
    isReady: isHost && isLive,
    isActive: isPreviewOpen || isRecording,
  });
  const audio = useCallAudio({ tiles: heard, isActive, onError: setNotice });
  const [isAudioOpen, setIsAudioOpen] = useState(false);
  const audioButtonRef = useRef(null);
  const soundOf = (list) => list.filter((t) => t.audioTrack && !t.hostMuted).map((t) => t.audioTrack);
  // People hidden from the recording are not heard in it either, unless the host wants that.
  const inRecording = heard.filter((t) => meeting.layout.hiddenAudio || !layout.isHidden(t));
  function drawReel(ctx, format) {
    studio.draw(ctx, format);
    if (isChatRecorded) drawRecordedChat(ctx, messages, format);
  }
  const recorder = useRecorder({
    openWide: studio.openWide,
    getStage: () => stageRef.current,
    draw: drawReel,
    quality: recordOptions.quality,
    reelLimit: recordOptions.reelLimit,
    audioTracks: soundOf(inRecording),
    ownTracks: soundOf(inRecording.filter((t) => t.isLocal)),
    hasOwnVolumes: audio.isChanged || inRecording.length < heard.length, // the tab's sound has everyone
    isLive,
    onChange: (kind) => {
      setIsRecording(Boolean(kind));
      actions.setRecording(kind);
    },
    onSlow: () => setNotice(STR.roomScreen.theRecordingMayBeSlow),
    onError: setNotice,
  });
  const { capture } = recorder;
  useLayoutEffect(() => setIsCapturing(Boolean(capture)), [capture]);
  const view = useViewMode({ roomRef, forceFocus: isCapturing, onError: setNotice });
  const captureBox = useCaptureBox(isCapturing);
  useKeepPlaying(roomRef, recorder.recording);
  const slowNames = useSlowVideos({ people, getDecodedFrames: actions.getDecodedFrames, enabled: isHost && isLive });

  const mainIds = (hasSpotlight ? [spotlight.spotlightId] : screenTiles.map((t) => t.id)).filter((id) => layout.shown.some((t) => t.id === id));
  const menuTile = popup?.tile && layout.shown.find((t) => t.id === popup.tile.id);
  const seconds = useCallTimer(meeting.startedAt, isLive);
  useLeaveWarning(isLive || recorder.recording);

  // Send my mic and camera state to the interviewer, who passes it on to everyone.
  const isReady = Boolean(media.stream);
  useEffect(() => {
    actions.setMedia({ ready: isReady, mic: media.micOn, video: media.camOn, screen: screen.screenStream?.getVideoTracks()[0].id || "" });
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
  }, [actions, media.videoTrack, media.camTrack]); // camTrack: the camera behind a changed background
  useEffect(() => {
    actions.setScreen(screen.screenStream);
  }, [actions, screen.screenStream]);

  // The meeting ended or I left: save the recording, stop sharing, bring the UI back.
  useEffect(() => {
    if (isActive) return;
    setPopup(null);
    recorder.stopAll();
    setIsPreviewOpen(false);
    setIsShareOpen(false);
    screen.stop();
    view.exitFocus();
  }, [isActive, recorder.stopAll, screen.stop]);

  function sendChat(text) {
    // The host's app refuses it too; without this, I would see a message that nobody got.
    if (isEmojiMessage(text) && !meeting.reactions.chat) return setNotice("Emoji in chat is off.");
    actions.sendChat(text);
    addMessage({ text, name, mine: true, time: new Date().toISOString() });
  }

  async function copyInvite(invite) {
    const link = inviteLink(roomId, invite.token);
    setIsInviting(false);
    try {
      await navigator.clipboard.writeText(link);
      setNotice(STR.roomScreen.inviteLinkForCopiedSend(invite.name));
    } catch {
      setNotice(STR.roomScreen.couldNotCopyTheLink(invite.name, link));
    }
  }

  const overlay = overlayFor({ isHost, phase, reason: meeting.reason, status, problem: meeting.problem, attempt: meeting.attempt, onRequest: actions.requestAccess, onRetry: actions.retry, onRejoin });

  // Phones: once people are in the call, the videos get this space; "More" brings the row back.
  const isCompact = isPhoneView && isLive && meeting.members.length > 1;
  const hasInviteBar = !isCompact || isInviting;
  const actionsOf = (tile) => {
    if (tile.isScreen) return [];
    const isMain = hasSpotlight && spotlight.spotlightId === tile.id;
    const isOff = audio.isOff(tile.id);
    return [
      isHost && !tile.isLocal && { label: tile.hostMuted ? "Unmute for everyone" : "Mute for everyone", run: () => actions.setHostMuted(tile.id, !tile.hostMuted) },
      !tile.isLocal && !audio.isSilent && !audio.isAllMuted && { label: isOff ? "Unmute for me" : "Mute for me", run: () => audio.togglePerson(tile.id, tile.name) },
      layout.shown.length > 1 && { label: isMain ? "Remove spotlight" : "Spotlight", run: () => spotlight.toggle(tile.id) },
      { label: "Full screen", run: popup.onFullScreen },
    ].filter(Boolean);
  };

  const showCallEnded = isHost && status === "ended";

  return (
    <div className={`room ${view.focus ? "focus" : ""} ${isCapturing ? "capturing" : ""} ${view.toolbarIdle && !isCapturing ? "ui-hidden" : ""}`} ref={roomRef}>
      <TopBar
        isHost={isHost}
        status={pillStatus({ isHost, phase, reason: meeting.reason, status })}
        count={isLive ? meeting.members.length : 0}
        seconds={seconds}
        isRecording={meeting.recording}
        invite={<InviteControl isActive={isHost ? !isEnded : phase === "joined" && isLive} access={meeting.inviteAccess} actions={actions} />}
      />
      {rotateTip.isShown && (
        <HintBar onClose={rotateTip.close}>{STR.roomScreen.rotateYourPhoneForThe}</HintBar>
      )}
      {isLive && !canShareWholeScreen() && deviceType() !== "mobile" && (
        <HintBar storageKey="share-hint-closed">{STR.roomScreen.thisBrowserDoesNotSupport}</HintBar>
      )}
      {isHost && !isEnded && hasInviteBar && <InviteBar onInvite={actions.invite} onCopy={copyInvite} />}
      {capture && <CaptureBar capture={capture} recorder={recorder} isHidden={!capture.isClean && view.toolbarIdle} />}
      {slowNames.map((slowName) => <p key={slowName} className="banner slow-video" role="status">{STR.roomScreen.theVideoOf} {slowName} {STR.roomScreen.isSlow}</p>)}
      <RequestBar requests={meeting.requests} onApprove={actions.approve} onReject={actions.reject} />
      {!isHost && <RecordingNotice isRecording={Boolean(meeting.recording)} people={meeting.members.length} />}
      {notice && (
        <p className="banner notice-bar" role="alert">
          <span>{notice}</span> <button className="btn small" type="button" onClick={() => setNotice("")}>{STR.common.ok}</button>
        </p>
      )}
      {media.flipProblem && (
        <p className="banner notice-bar" role="alert">
          <span>{media.flipProblem}</span>{" "}
          {media.canFlip && <button className="btn small" type="button" disabled={media.isFlipping} onClick={media.flipCam}>Try again</button>}{" "}
          <button className="btn small" type="button" onClick={media.closeFlipProblem}>{STR.common.ok}</button>
        </p>
      )}
      {screen.fileShare && <PhoneShareBar share={screen.fileShare} isPlaying={screen.isPlaying} onStop={screen.stop} />}
      <div className="room-body">
        <Stage
          isSwitchingCamera={media.isFlipping}
          stageRef={stageRef}
          captureBox={captureBox}
          layout={layout}
          canResize={isLive && (!isCapturing || Boolean(capture?.isClean))}
          onMenu={isLive ? (tile, anchor, onFullScreen) => setPopup((old) => (old?.anchor === anchor ? null : { tile, anchor, onFullScreen })) : null}
          tiles={layout.shown}
          mainIds={mainIds}
          note={overlay ? "" : stageNote({ isHost, phase, status, problem: meeting.problem })}
          isSharing={Boolean(screen.screenStream)}
          onStopSharing={screen.fileShare ? null : screen.stop}
          overlay={showCallEnded ? null : overlay}
          audio={audio}
          onSpotlight={spotlight.toggle}
          badge={channel.badge?.isExample && (isCapturing || recorder.recording) ? null : channel.badge}
          onHostMute={isHost ? actions.setHostMuted : null}
        />
        <Sidebar
          isSheet={isPhoneView}
          isOpen={isSheetOpen}
          onClose={() => setIsSheetOpen(false)}
          onUnread={setUnread}
          isHost={isHost}
          roomId={roomId}
          messages={messages}
          canSend={phase === "joined" && isLive}
          onSend={sendChat}
          chatModes={
            <ChatModes
              asked={askedMode}
              extraButton={isHost && <SpecialsButton disabled={phase !== "joined" || !isLive} onSend={actions.sendSpecial} />}
              canSend={phase === "joined" && isLive}
              onReact={actions.sendReaction}
              onChat={sendChat}
              allowed={meeting.reactions}
              isRecording={Boolean(meeting.recording) || isCapturing || recorder.recording}
              recordedChat={isCapturing && isChatRecorded ? messages : null}
              onSettings={actions.setReactionSettings}
              onBlock={actions.setReactionsBlocked}
              // Silent while this tab is recorded: the recording contains the tab's sound.
              volume={isCapturing || audio.isSilent || audio.isAllMuted ? 0 : audio.volume ?? 1}
            />
          }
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
              {isHost && <ChannelBadgeSettings settings={channel.settings} onChange={channel.change} isRecording={recorder.recording || recorder.starting} />}
              <RecordingOptions
                options={recordOptions}
                onChange={(patch) => setRecordOptions((old) => ({ ...old, ...patch }))}
                isRecording={recorder.recording || recorder.starting}
              />
            </PeoplePanel>
          }
        />
        <SpecialEffects hostId={people.find((p) => p.isHost)?.id} volume={isCapturing || audio.isSilent || audio.isAllMuted ? 0 : audio.volume ?? 1} isPaused={isCapturing} />
      </div>
      {showCallEnded && <CallEnded roomId={roomId} isRecorderBusy={recorder.recording} />}
      <HiddenTiles tiles={layout.hiddenTiles} audio={audio} isVisible={Boolean(capture?.isClean)} />
      {menuTile && <TileMenu key={menuTile.id} layout={layout} tile={menuTile} anchor={popup.anchor} actions={actionsOf(menuTile)} onClose={() => setPopup(null)} />}
      {popup && !popup.tile && isLive && <LayoutPanel layout={layout} room={meeting.layout} anchor={popup.anchor} onClose={() => setPopup(null)} />}
      <p className="sr-only" aria-live="polite">{layout.message}</p>
      <p className="sr-only" aria-live="polite">{audio.message}</p>
      {audio.needsTap && !isCapturing && <button className="btn primary enable-audio" type="button">{STR.roomScreen.tapToEnableAudio}</button>}
      {isDebugOpen && !isCapturing && <DebugPanel meeting={meeting} audio={audio} onClose={closeDebug} />}
      <Controls isBackgroundOpen={Boolean(backgroundAnchor)} onBackground={isHost || hasBackgrounds ? (anchor) => setBackgroundAnchor((old) => (old ? null : anchor)) : null} isFiltersOpen={Boolean(filtersAnchor)} onFilters={isHost || hasFilters ? (anchor) => setFiltersAnchor((old) => (old ? null : anchor)) : null} isLayoutOpen={Boolean(popup && !popup.tile)} onLayout={(anchor) => setPopup((old) => (old && !old.tile ? null : { anchor }))} audio={audio} audioButtonRef={audioButtonRef} isAudioOpen={isAudioOpen} onAudio={() => setIsAudioOpen((open) => !open)} isHost={isHost} meeting={meeting} media={media} screen={screen} recorder={recorder} view={view} isLive={isLive} canShare={canShare} canLeave={isInside} color={people.find((t) => t.isLocal)?.color} landscape={landscape} fit={fit} onFit={setFit} onPreview={() => setIsPreviewOpen(true)} onPhoneShare={() => setIsShareOpen(true)} onReact={openChat("react")} onChat={openChat("chat")} unread={unread} onInvite={isHost && isCompact ? () => setIsInviting((on) => !on) : null} />
      {isMicHelpOpen && isTouch && micProblem && isActive && <MicHelp problem={micProblem} onRetry={media.toggleMic} onClose={() => setIsMicHelpOpen(false)} />}
      {isAudioOpen && isActive && !isCapturing && <AudioMenu audio={audio} anchorRef={audioButtonRef} onClose={() => setIsAudioOpen(false)} />}
      {filtersAnchor && hasFilters && <FiltersPanel filter={ownFilter} ar={meeting.arAccess} looks={meeting.lookAccess} settings={filterSettings} actions={actions} isCameraOn={media.camOn} anchor={filtersAnchor} onClose={() => setFiltersAnchor(null)} />}
      {backgroundAnchor && hasBackgrounds && <BackgroundPanel background={chosenBackground} settings={backgroundSettings} isHeld={isBackgroundHeld} actions={actions} isCameraOn={media.camOn} anchor={backgroundAnchor} onClose={() => setBackgroundAnchor(null)} />}
      {isShareOpen && canShare && <PhoneShareDialog screen={screen} onClose={() => setIsShareOpen(false)} />}
      {isPreviewOpen && (
        <PreviewModal layout={layout} studio={studio} placeholders={buildPlaceholders(meeting)} onClose={() => setIsPreviewOpen(false)} />
      )}
    </div>
  );
}
