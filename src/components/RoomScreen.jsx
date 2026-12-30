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
import { MAX_CHAT_LENGTH } from "../lib/config.js";

/** Hooks ko jodta hai aur layout banata hai; asli kaam hooks aur chhote components mein hai. */
export default function RoomScreen({ roomId, isHost, name }) {
  const [remoteName, setRemoteName] = useState(isHost ? "Candidate" : "Interviewer");
  const [messages, setMessages] = useState([]);
  const [chatReady, setChatReady] = useState(false);
  const [remoteRecording, setRemoteRecording] = useState(false);
  const [notice, setNotice] = useState("");
  const nextId = useRef(0);

  const media = useLocalMedia();

  const addMessage = (message) =>
    setMessages((list) => [...list, { ...message, id: nextId.current++ }]);

  // Doosri taraf ka data bharose layak nahi, isliye type aur length yahin theek karo.
  function handleMessage(msg) {
    if (msg.type === "hello" && msg.name) setRemoteName(String(msg.name).slice(0, 60));
    if (msg.type === "rec") setRemoteRecording(msg.on === true);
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
    setChatReady(true);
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
  const recorder = useRecorder({
    localStream: media.stream,
    remoteStream: call.remoteStream,
    roomId,
    onChange: useCallback((on) => call.send({ type: "rec", on }), [call.send]),
    onError: setNotice,
  });
  const seconds = useCallTimer(isLive);
  useLeaveWarning(isLive || recorder.recording);

  // Call khatam: pehle recording save karo, phir screen, camera aur mic band karo.
  useEffect(() => {
    if (!isEnded) return;
    recorder.stop();
    screen.stop();
    media.stop();
    setRemoteRecording(false);
  }, [isEnded, recorder.stop, screen.stop, media.stop]);

  function sendChat(text) {
    const message = { type: "chat", name, text, time: new Date().toISOString() };
    call.send(message);
    addMessage({ ...message, mine: true });
  }

  return (
    <div className="room">
      <TopBar isHost={isHost} status={call.status} seconds={seconds} isRecording={recorder.recording || remoteRecording} />
      {isHost && <InviteBar roomId={roomId} />}
      {remoteRecording && <p className="banner" role="alert">Ye interview record ho raha hai</p>}
      {notice && (
        <p className="banner error" role="alert">
          {notice} <button className="btn" type="button" onClick={() => setNotice("")}>Theek hai</button>
        </p>
      )}
      <div className="room-body">
        <Stage
          media={media}
          screenStream={screen.screenStream}
          remoteStream={call.remoteStream}
          remoteName={remoteName}
          status={call.status}
          endReason={call.endReason}
        />
        <Sidebar isHost={isHost} roomId={roomId} messages={messages} canSend={chatReady && !isEnded} onSend={sendChat} />
      </div>
      <Controls media={media} screen={screen} recorder={recorder} isLive={isLive} disabled={!media.stream || isEnded} onEnd={call.endCall} />
    </div>
  );
}
