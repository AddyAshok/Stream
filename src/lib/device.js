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

/** iPhone or iPad. A new iPad calls itself a Mac, but a Mac has no touch screen. */
export const isAppleMobile = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** Phones and tablets, whatever the size of the window. */
export const isHandheld = () => deviceType() === "mobile" || isAppleMobile() || /Android/i.test(navigator.userAgent);

const IN_APP = [
  ["WhatsApp", /WhatsApp/i],
  ["Instagram", /Instagram/i],
  ["Messenger", /MessengerForiOS|FB_IAB\/Orca|FBAN\/Messenger/i],
  ["Facebook", /FBAN|FBAV|FB_IAB/i],
  ["LinkedIn", /LinkedInApp/i],
  ["Telegram", /Telegram/i],
  ["Snapchat", /Snapchat/i],
  ["X", /Twitter/i],
  ["WeChat", /MicroMessenger/i],
  ["Line", /\bLine\//i],
  ["Google app", /\bGSA\//i],
];

/** Name of the app whose built-in browser shows this page, "this app" if unknown, "" in a normal browser. */
export function inAppBrowser(userAgent = navigator.userAgent) {
  const known = IN_APP.find(([, pattern]) => pattern.test(userAgent));
  if (known) return known[0];
  const isAndroidView = /Android/i.test(userAgent) && /; wv\)/.test(userAgent);
  // Apps on iPhone leave "Safari" out; so does this page when opened from the home screen.
  const isAppleView = /iPhone|iPad|iPod/.test(userAgent) && /AppleWebKit/.test(userAgent) && !/Safari\//.test(userAgent) && !navigator.standalone;
  return isAndroidView || isAppleView ? "this app" : "";
}
