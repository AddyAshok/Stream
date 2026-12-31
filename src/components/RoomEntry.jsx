import { useState } from "react";
import { useLocalMedia } from "../hooks/useLocalMedia.js";
import Lobby from "./Lobby.jsx";
import RoomScreen from "./RoomScreen.jsx";

/** A participant sees the lobby first; nothing connects before Join. Mic and camera carry over into the room. */
export default function RoomEntry({ isHost, name, onName, ...room }) {
  const media = useLocalMedia({ isHost });
  const [isJoined, setIsJoined] = useState(isHost);

  if (!isJoined) {
    return (
      <Lobby
        media={media}
        defaultName={name}
        onJoin={(value) => {
          onName(value);
          setIsJoined(true);
        }}
      />
    );
  }
  return (
    <RoomScreen
      {...room}
      isHost={isHost}
      name={name}
      media={media}
      onRejoin={() => {
        if (isHost) return window.location.reload();
        media.stop();
        setIsJoined(false);
      }}
    />
  );
}
