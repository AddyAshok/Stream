/** False in most phone browsers. */
export const canCaptureScreen = () => Boolean(navigator.mediaDevices?.getDisplayMedia);

/** Android browsers may have the function, but it always refuses there. */
export const canShareWholeScreen = () => canCaptureScreen() && !/Android/i.test(navigator.userAgent);

/** "mobile" for phones, "desktop" for laptops, desktops and tablets. Sent when joining. */
export function deviceType() {
  if (navigator.userAgentData?.mobile || /iPhone|iPod|Android.+Mobile/i.test(navigator.userAgent)) return "mobile";
  const isTouch = window.matchMedia("(pointer: coarse)").matches;
  return isTouch && Math.min(window.screen.width, window.screen.height) < 600 ? "mobile" : "desktop";
}
