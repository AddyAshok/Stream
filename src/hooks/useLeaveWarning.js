import { useEffect } from "react";

/** During a call, the browser warns before the tab is closed or refreshed. */
export function useLeaveWarning(active) {
  useEffect(() => {
    if (!active) return;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = ""; // for older browsers
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [active]);
}
