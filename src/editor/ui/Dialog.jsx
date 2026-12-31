import { useEffect, useRef } from "react";
import { STR } from "../../strings.js";

/** Modal window. Escape closes it unless something is running. */
export default function Dialog({ title, onClose, isBusy, children }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} className="editor-dialog" aria-label={title} onCancel={(e) => { e.preventDefault(); if (!isBusy) onClose(); }}>
      <header><h2>{title}</h2><button className="btn small" type="button" aria-label={STR.common.close} disabled={isBusy} onClick={onClose}>X</button></header>
      {children}
    </dialog>
  );
}
