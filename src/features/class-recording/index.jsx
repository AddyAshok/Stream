import { Component, Suspense, lazy, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CLASS_RECORDING_ON } from "./config.js";
import { STR } from "./strings.js";
import css from "./ClassRecording.module.css";

// Loaded only when it is opened, so the start screen stays as light as before.
const ClassRecording = lazy(() => import("./ClassRecording.jsx"));

/** Whatever breaks in here, the start screen goes on with a short note under the button. */
class Boundary extends Component {
  state = { isBroken: false };
  static getDerivedStateFromError = () => ({ isBroken: true });
  componentDidCatch(err) {
    console.error("Class recording failed:", err);
  }
  render() {
    return this.state.isBroken ? <p className="notice" role="alert">{STR.broken}</p> : this.props.children;
  }
}

/** Covers the start screen, which stays as it is underneath and cannot be reached meanwhile. */
function Page({ onClose }) {
  useEffect(() => {
    const root = document.getElementById("root");
    root.inert = true;
    return () => {
      root.inert = false;
    };
  }, []);
  return createPortal(
    <div className={css.page}>
      <Suspense fallback={<p className={css.loading} role="status">{STR.loading}</p>}><ClassRecording onClose={onClose} /></Suspense>
    </div>,
    document.body,
  );
}

function RecordClassButton() {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button className="btn" type="button" onClick={() => setIsOpen(true)}>{STR.button}</button>
      <p className="hint">{STR.helper}</p>
      {isOpen && <Page onClose={() => setIsOpen(false)} />}
    </>
  );
}

export default function RecordClass() {
  return CLASS_RECORDING_ON ? <Boundary><RecordClassButton /></Boundary> : null;
}
