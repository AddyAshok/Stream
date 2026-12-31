import { useEffect, useRef, useState } from "react";
import InvitePopup from "./InvitePopup.jsx";
import css from "./invites.module.css";

/**
 * The Invite button in the room header with its popup. Without permission it renders nothing at all.
 * access: { canInvite, link, settings }; settings only for the host.
 */
export default function InviteControl({ isActive, access, actions }) {
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef(null);
  const headerRef = useRef(null); // set while the popup is open
  const isVisible = isActive && access.canInvite;
  const isShown = isVisible && isOpen;

  useEffect(() => {
    if (isShown || !headerRef.current) return;
    // Closed by the user, or the permission is gone and the button with it.
    const header = headerRef.current;
    headerRef.current = null;
    setIsOpen(false);
    if (buttonRef.current) return buttonRef.current.focus();
    header.tabIndex = -1;
    header.focus();
  }, [isShown]);

  function open() {
    headerRef.current = buttonRef.current.closest("header");
    actions.askInviteLink();
    setIsOpen(true);
  }

  if (!isVisible) return null;
  return (
    <>
      <button ref={buttonRef} className={`btn small ${css.button}`} type="button" aria-haspopup="dialog" aria-label="Invite" onClick={open}>
        <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM3.5 20a6.5 6.5 0 0 1 13 0M18.5 8v6M15.5 11h6" /></svg>
        <span>Invite</span>
      </button>
      {isOpen && <InvitePopup link={access.link} settings={access.settings} onShare={actions.recordInvite} onMode={actions.setInviteMode} onAllow={actions.setMayInvite} onClose={() => setIsOpen(false)} />}
    </>
  );
}
