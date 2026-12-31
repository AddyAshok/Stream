/** Keeps the screen on until the returned function is called. onFail: the browser cannot do it. */
export function keepAwake(onFail) {
  if (!navigator.wakeLock) {
    onFail();
    return () => {};
  }
  let lock = null;
  let isOver = false;
  async function hold() {
    if (document.visibilityState !== "visible") return; // the browser gives the lock back when the tab is hidden
    try {
      const next = await navigator.wakeLock.request("screen");
      if (isOver) next.release();
      else lock = next;
    } catch {
      if (!isOver) onFail(); // for example battery saver
    }
  }
  hold();
  document.addEventListener("visibilitychange", hold);
  return () => {
    isOver = true;
    document.removeEventListener("visibilitychange", hold);
    lock?.release().catch(() => {});
  };
}
