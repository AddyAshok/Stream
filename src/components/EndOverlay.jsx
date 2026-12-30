const REASON_TEXT = {
  self: "Aapne call khatam ki.",
  remote: "Doosri taraf se call band ho gayi.",
  lost: "Internet connection toot gaya. Dobara join karke dekho.",
  busy: "Is room mein pehle se koi candidate juda hai. Thodi der baad dobara join karo.",
  unsupported: "Ye browser video call support nahi karta. Chrome, Edge ya Safari ka naya version use karo.",
};

export default function EndOverlay({ reason }) {
  return (
    <div className="overlay" role="alert">
      <h2>{reason === "busy" ? "Room busy hai" : "Interview khatam"}</h2>
      <p>{REASON_TEXT[reason]}</p>
      <button className="btn primary" type="button" onClick={() => window.location.reload()}>
        Dobara join karo
      </button>
    </div>
  );
}
