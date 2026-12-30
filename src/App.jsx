import { useState } from "react";
import LoginScreen from "./components/LoginScreen.jsx";
import RoomScreen from "./components/RoomScreen.jsx";
import SetupScreen from "./components/SetupScreen.jsx";
import { createRoomId, isHostLoggedIn, isValidRoomId, loadName, saveName, setHostLoggedIn } from "./lib/utils.js";

// Router ki jagah sirf query params: ?r=ROOM&i=TOKEN (invited participant), ?r=ROOM&h=1 (interviewer).
const params = new URLSearchParams(window.location.search);
const roomId = params.get("r");
const isHost = params.get("h") === "1";
const hasRoom = isValidRoomId(roomId);
const isCandidate = hasRoom && !isHost;
const inviteToken = params.get("i") || "";
// Har invite ka naam alag yaad rakho, taaki ek browser mein do participants ke naam na mile.
const nameKey = isCandidate ? `candidate-${inviteToken || roomId}` : "interviewer";

export default function App() {
  const [loggedIn, setLoggedIn] = useState(isHostLoggedIn);
  const [name, setName] = useState(() => loadName(nameKey));

  function changeLogin(on) {
    setHostLoggedIn(on);
    setLoggedIn(on);
  }

  // Candidate link se seedha aata hai: password nahi, pehli baar sirf naam.
  if (isCandidate && !name) {
    return (
      <SetupScreen
        heading="Join the interview"
        hint="After your invite is checked, the browser will ask for camera and mic permission."
        buttonText="Join"
        defaultName=""
        onSubmit={(value) => {
          saveName(nameKey, value);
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
        heading="Start a new interview"
        hint="In the room, you can create a separate invite link for each participant."
        buttonText="Create interview room"
        notice={roomId === null ? "" : "This room link is not valid. Create a new room or ask for the correct link."}
        defaultName={name}
        onSubmit={(value) => {
          saveName("interviewer", value);
          window.location.search = `?r=${createRoomId()}&h=1`;
        }}
        onLogout={() => changeLogin(false)}
      />
    );
  }

  // Request approve hone par token URL mein daalo, taaki refresh ke baad bhi invite bana rahe.
  function rememberToken(token) {
    saveName(`candidate-${token}`, name);
    window.history.replaceState(null, "", `?r=${roomId}&i=${token}`);
  }

  return <RoomScreen roomId={roomId} isHost={isHost} token={inviteToken} name={name || "Interviewer"} onToken={rememberToken} />;
}
