import { Suspense, lazy, useState } from "react";
import LoginScreen from "./components/LoginScreen.jsx";
import RoomEntry from "./components/RoomEntry.jsx";
import SetupScreen from "./components/SetupScreen.jsx";
import { createRoomId, isHostLoggedIn, isValidRoomId, loadName, saveName, setHostLoggedIn } from "./lib/utils.js";
import { STR } from "./strings.js";

// The editor is large, so it is loaded only when it is opened.
const EditorPage = lazy(() => import("./editor/EditorPage.jsx"));
const ProjectList = lazy(() => import("./editor/ProjectList.jsx"));

// No router, only query params: ?r=ROOM&i=TOKEN (invited participant), ?r=ROOM&h=1 (interviewer),
// ?edit=PROJECT (video editor), ?edit=list (saved projects).
const params = new URLSearchParams(window.location.search);
const roomId = params.get("r");
const isHost = params.get("h") === "1";
const hasRoom = isValidRoomId(roomId);
const isCandidate = hasRoom && !isHost;
const editId = params.get("edit");
const inviteToken = params.get("i") || "";
// Remember a separate name per invite, so two participants in one browser do not mix.
const nameKey = isCandidate ? `candidate-${inviteToken || roomId}` : "interviewer";

export default function App() {
  const [loggedIn, setLoggedIn] = useState(isHostLoggedIn);
  const [name, setName] = useState(() => loadName(nameKey));
  const [token, setToken] = useState(inviteToken);

  function changeLogin(on) {
    setHostLoggedIn(on);
    setLoggedIn(on);
  }

  // Creating a room and opening one with &h=1 both need the host login.
  if (!isCandidate && !loggedIn) return <LoginScreen onLogin={() => changeLogin(true)} />;

  if (editId && !hasRoom) {
    return (
      <Suspense fallback={<p className="setup" role="status">{STR.app.openingTheEditor}</p>}>
        {/^[a-z0-9]{12}$/.test(editId) ? <EditorPage projectId={editId} /> : <ProjectList />}
      </Suspense>
    );
  }

  if (!hasRoom) {
    return (
      <SetupScreen
        heading={STR.app.startANewInterview}
        hint={STR.app.inTheRoomYouCan}
        buttonText={STR.app.createInterviewRoom}
        notice={roomId === null ? "" : STR.app.thisRoomLinkIsNot}
        defaultName={name}
        onSubmit={(value) => {
          saveName("interviewer", value);
          window.location.search = `?r=${createRoomId()}&h=1`;
        }}
        onLogout={() => changeLogin(false)}
      />
    );
  }

  function changeName(value) {
    saveName(nameKey, value);
    setName(value);
  }

  // Once a request is approved, put the token in the URL, so the invite survives a refresh.
  function rememberToken(next) {
    saveName(`candidate-${next}`, name);
    setToken(next);
    window.history.replaceState(null, "", `?r=${roomId}&i=${next}`);
  }

  return <RoomEntry roomId={roomId} isHost={isHost} token={token} name={isHost ? name || STR.common.interviewer : name} onName={changeName} onToken={rememberToken} />;
}
