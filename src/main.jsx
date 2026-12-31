import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";

// Coming back with the Back button can show a frozen copy whose connection is gone.
window.addEventListener("pageshow", (e) => e.persisted && window.location.reload());

// StrictMode jaan-boojh kar nahi lagaya: dev mein wo effects do baar chalata hai,
// jisse "hr-ROOM" peer id do baar register hoti aur "unavailable-id" error aata.
createRoot(document.getElementById("root")).render(<App />);
