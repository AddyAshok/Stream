import { useCallback, useEffect, useRef, useState } from "react";
import Controls from "./Controls.jsx";
import InviteBar from "./InviteBar.jsx";
import Sidebar from "./Sidebar.jsx";
import Stage from "./Stage.jsx";
import TopBar from "./TopBar.jsx";
import { useCallTimer } from "../hooks/useCallTimer.js";
import { useLeaveWarning } from "../hooks/useLeaveWarning.js";
import { useLocalMedia } from "../hooks/useLocalMedia.js";
import { usePeerCall } from "../hooks/usePeerCall.js";
import { useRecorder } from "../hooks/useRecorder.js";
import { useScreenShare } from "../hooks/useScreenShare.js";
import { useViewMode } from "../hooks/useViewMode.js";
import { MAX_CHAT_LENGTH } from "../config.js";

/** Hooks ko jodta hai aur layout banata hai; asli kaam hooks aur chhote components mein hai. */
export default function RoomScreen({ roomId, isHost, name }) {
  const [remoteName, setRemoteName] = useState(isHost ? "Candidate" : "Interviewer");
  const [messages, setMessages] = useState([]);
  const [dataOpens, setDataOpens] = useState(0); // data channel kitni baar khula
  const [remoteState, setRemoteState] = useState({ mic: true, video: true });
  const [spotlight, setSpotlight] = useState(false);
  const [remoteRecording, setRemoteRecording] = useState(false);
  const [notice, setNotice] = useState("");
  const nextId = useRef(0);
  const roomRef = useRef(null);

  const media = useLocalMedia();
  const view = useViewMode({ roomRef, onError: setNotice });

  const addMessage = (message) =>
    setMessages((list) => [...list, { ...message, id: nextId.current++ }]);

  // Doosri taraf ka data bharose layak nahi, isliye type aur length yahin theek karo.
  function handleMessage(msg) {
    if (msg.type === "hello" && msg.name) setRemoteName(String(msg.name).slice(0, 60));
    if (msg.type === "rec") setRemoteRecording(msg.on === true);
    if (msg.type === "state") setRemoteState({ mic: msg.mic !== false, video: msg.video !== false });
    if (msg.type === "spotlight" && !isHost) setSpotlight(msg.on === true); // sirf host chun sakta hai
    if (msg.type === "chat") {
      const time = Number.isNaN(Date.parse(msg.time)) ? new Date().toISOString() : msg.time;
      addMessage({
        name: String(msg.name || remoteName).slice(0, 60),
        text: String(msg.text ?? "").slice(0, MAX_CHAT_LENGTH),
        time,
      });
    }
  }

  function handleDataOpen() {
    setDataOpens((n) => n + 1);
    call.send({ type: "hello", name });
    // Data channel recording ke baad khula ho to bhi notice zaroor pahunche.
    if (recorder.recording) call.send({ type: "rec", on: true });
  }

  const call = usePeerCall({
    roomId,
    isHost,
    localStream: media.stream,
    getOutgoingStream: () => screen.getOutgoingStream(),
    onDataOpen: handleDataOpen,
    onMessage: handleMessage,
  });
  const isLive = call.status === "connected";
  const isEnded = call.status === "ended";

  const screen = useScreenShare({
    cameraStream: media.stream,
    replaceVideoTrack: call.replaceVideoTrack,
    isEnded,
    onError: setNotice,
  });

  // Screen aur recording dono yahi tiles dikhate hain; host hamesha pehle.
  const videoOn = media.camOn || Boolean(screen.screenStream);
  const localTile = {
    isLocal: true,
    isHost,
    stream: screen.screenStream || media.stream,
    name,
    micOn: media.micOn,
    videoOn,
    mirrored: !screen.screenStream,
  };
  const remoteTile = {
    isLocal: false,
    isHost: !isHost,
    stream: call.remoteStream,
    name: remoteName,
    micOn: remoteState.mic,
    videoOn: remoteState.video,
  };
  const tiles = isHost ? [localTile, remoteTile] : [remoteTile, localTile];

  const recorder = useRecorder({
    tiles,
    audioStreams: [media.stream, call.remoteStream],
    isLive,
    onChange: useCallback((on) => call.send({ type: "rec", on }), [call.send]),
    onError: setNotice,
  });
  const seconds = useCallTimer(isLive);
  useLeaveWarning(isLive || recorder.recording);

  // Mic/camera aur spotlight ki haalat doosri taraf bhejo (naya connection khulne par bhi).
  useEffect(() => {
    call.send({ type: "state", mic: media.micOn, video: videoOn });
  }, [dataOpens, media.micOn, videoOn, call.send]);
  useEffect(() => {
    if (isHost) call.send({ type: "spotlight", on: spotlight });
  }, [dataOpens, isHost, spotlight, call.send]);

  // Call khatam: pehle recording save karo, phir screen, camera aur mic band karo.
  useEffect(() => {
    if (!isEnded) return;
    recorder.stop();
    screen.stop();
    media.stop();
    setRemoteRecording(false);
    view.exitFocus();
  }, [isEnded, recorder.stop, screen.stop, media.stop]);

  function sendChat(text) {
    const message = { type: "chat", name, text, time: new Date().toISOString() };
    call.send(message);
    addMessage({ ...message, mine: true });
  }

  return (
    <div className={`room ${view.focus ? "focus" : ""}`} ref={roomRef}>
      <TopBar isHost={isHost} status={call.status} seconds={seconds} isRecording={recorder.recording || remoteRecording} />
      {isHost && <InviteBar roomId={roomId} />}
      {remoteRecording && <p className="banner" role="alert">Ye interview record ho raha hai</p>}
      {notice && (
        <p className="banner error" role="alert">
          {notice} <button className="btn" type="button" onClick={() => setNotice("")}>Theek hai</button>
        </p>
      )}
      <div className="room-body">
        <Stage tiles={tiles} spotlight={spotlight} mediaError={media.error} ended={isEnded} endReason={call.endReason} />
        <Sidebar isHost={isHost} roomId={roomId} messages={messages} canSend={dataOpens > 0 && !isEnded} onSend={sendChat} />
      </div>
      <Controls
        isHost={isHost}
        media={media}
        screen={screen}
        recorder={recorder}
        view={view}
        spotlight={spotlight}
        onSpotlight={() => setSpotlight((on) => !on)}
        isLive={isLive}
        disabled={!media.stream || isEnded}
        onEnd={call.endCall}
      />
    </div>
  );
}
