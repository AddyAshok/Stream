import { useEffect } from "react";

/** Call active ho to tab band/refresh karne se pehle browser warning dikhata hai. */
export function useLeaveWarning(active) {
  useEffect(() => {
    if (!active) return;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = ""; // purane browsers ke liye
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [active]);
}
