import { useState } from "react";

/** Interviewer yahan se naam likh kar invite karta hai; har invite ka apna link copy hota hai. */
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
      <label htmlFor="invite-name">Invite participant</label>
      <input
        id="invite-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Participant's name"
        maxLength={60}
        autoComplete="off"
      />
      <button className="btn" type="submit" disabled={!name.trim()}>Copy invite link</button>
    </form>
  );
}
