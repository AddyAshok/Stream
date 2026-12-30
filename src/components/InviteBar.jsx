import { useRef, useState } from "react";
import { candidateLink } from "../lib/utils.js";

/** Candidate ka link dikhata aur copy karta hai (sirf interviewer ke liye). */
export default function InviteBar({ roomId }) {
  const inputRef = useRef(null);
  const [message, setMessage] = useState("");
  const link = candidateLink(roomId);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setMessage("Link copy ho gaya");
    } catch {
      inputRef.current.select();
      setMessage("Copy nahi hua. Link select hai, Ctrl+C dabao.");
    }
    setTimeout(() => setMessage(""), 4000);
  }

  return (
    <div className="invite">
      <label htmlFor="invite-link">Candidate ka link</label>
      <input id="invite-link" ref={inputRef} readOnly value={link} onFocus={(e) => e.target.select()} />
      <button className="btn" type="button" onClick={copy}>Link copy karo</button>
      <span className="invite-message" role="status">{message}</span>
    </div>
  );
}
