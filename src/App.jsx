import { useState } from "react";
import LoginScreen from "./components/LoginScreen.jsx";
import RoomScreen from "./components/RoomScreen.jsx";
import SetupScreen from "./components/SetupScreen.jsx";
import { createRoomId, isHostLoggedIn, isValidRoomId, loadName, saveName, setHostLoggedIn } from "./lib/utils.js";

// Router ki jagah sirf query params: ?r=ROOM (candidate), ?r=ROOM&h=1 (interviewer).
const params = new URLSearchParams(window.location.search);
const roomId = params.get("r");
const isHost = params.get("h") === "1";
const hasRoom = isValidRoomId(roomId);
const isCandidate = hasRoom && !isHost;

export default function App() {
  const [loggedIn, setLoggedIn] = useState(isHostLoggedIn);
  const [name, setName] = useState(() => loadName(isCandidate ? "candidate" : "interviewer"));

  function changeLogin(on) {
    setHostLoggedIn(on);
    setLoggedIn(on);
  }

  // Candidate link se seedha aata hai: password nahi, pehli baar sirf naam.
  if (isCandidate && !name) {
    return (
      <SetupScreen
        heading="Interview join karo"
        hint="Agle step par browser camera aur mic ki permission maangega."
        buttonText="Join karo"
        defaultName=""
        onSubmit={(value) => {
          saveName("candidate", value);
          setName(value);
        }}
      />
    );
  }

  // Naya room banane aur &h=1 wale room, dono ke liye host login zaroori hai.
  if (!isCandidate && !loggedIn) return <LoginScreen onLogin={() => changeLogin(true)} />;

  if (!hasRoom) {
    return (
      <SetupScreen
        heading="Naya interview shuru karo"
        hint="Room banne ke baad aapko candidate ke liye ek link milega."
        buttonText="Create interview room"
        notice={roomId === null ? "" : "Ye room link sahi nahi hai. Naya room banao ya sahi link maango."}
        defaultName={name}
        onSubmit={(value) => {
          saveName("interviewer", value);
          window.location.search = `?r=${createRoomId()}&h=1`;
        }}
        onLogout={() => changeLogin(false)}
      />
    );
  }

  return <RoomScreen roomId={roomId} isHost={isHost} name={name || "Interviewer"} />;
}
