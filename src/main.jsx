import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";
import "./features/mobile/mobile.css";

// Coming back with the Back button can show a frozen copy whose connection is gone.
window.addEventListener("pageshow", (e) => e.persisted && window.location.reload());

// No StrictMode on purpose: in development it runs effects twice, which would register
// the "hr-ROOM" peer id twice and give an "unavailable-id" error.
createRoot(document.getElementById("root")).render(<App />);
