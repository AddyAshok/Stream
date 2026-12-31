import { useState } from "react";
import { STR } from "../strings.js";

/** The interviewer types a name here to invite someone; every invite has its own link to copy. */
export default function InviteBar({ onInvite, onCopy }) {
  const [name, setName] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim()) return;
    onCopy(onInvite(name));
    setName("");
  }

  return (
    <form className="invite" onSubmit={handleSubmit}>
      <label htmlFor="invite-name">{STR.inviteBar.inviteParticipant}</label>
      <input
        id="invite-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={STR.inviteBar.participantSName}
        maxLength={60}
        autoComplete="off"
      />
      <button className="btn" type="submit" disabled={!name.trim()}>{STR.inviteBar.copyInviteLink}</button>
    </form>
  );
}
