import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";

// StrictMode jaan-boojh kar nahi lagaya: dev mein wo effects do baar chalata hai,
// jisse "hr-ROOM" peer id do baar register hoti aur "unavailable-id" error aata.
createRoot(document.getElementById("root")).render(<App />);
