import { useState } from "react";
import SetupScreen from "./components/SetupScreen.jsx";
import RoomScreen from "./components/RoomScreen.jsx";
import { createRoomId, isValidRoomId, loadName, saveName } from "./lib/utils.js";

// Router ki jagah sirf query params: ?r=ROOM (candidate), ?r=ROOM&h=1 (interviewer).
const params = new URLSearchParams(window.location.search);
const roomId = params.get("r");
const isHost = params.get("h") === "1";
const role = isHost ? "interviewer" : "candidate";

export default function App() {
  const [name, setName] = useState(() => loadName(role));

  if (!isValidRoomId(roomId)) {
    return (
      <SetupScreen
        heading="Naya interview shuru karo"
        hint="Room banne ke baad aapko candidate ke liye ek link milega."
        buttonText="Interview room banao"
        notice={roomId === null ? "" : "Ye room link sahi nahi hai. Naya room banao ya sahi link maango."}
        defaultName={loadName("interviewer")}
        onSubmit={(value) => {
          saveName("interviewer", value);
          window.location.search = `?r=${createRoomId()}&h=1`;
        }}
      />
    );
  }

  // Candidate seedha link se aata hai, isliye pehli baar uska naam yahin poochte hain.
  if (!isHost && !name) {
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

  return <RoomScreen roomId={roomId} isHost={isHost} name={name || "Interviewer"} />;
}
