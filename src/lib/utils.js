import { STR } from "../strings.js";

// localStorage can throw in private mode or when blocked, hence the wrappers.
export function readStore(key) {
  try {
    return localStorage.getItem(key) || "";
  } catch {
    return "";
  }
}

export function writeStore(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

// A separate key per role, so names do not mix when testing in one browser.
export const loadName = (role) => readStore(`name-${role}`);
export const saveName = (role, name) => writeStore(`name-${role}`, name);

// The host login is remembered for this tab only (it survives a refresh).
const LOGIN_KEY = "host-logged-in";

export function isHostLoggedIn() {
  try {
    return sessionStorage.getItem(LOGIN_KEY) === "1";
  } catch {
    return false;
  }
}

export function setHostLoggedIn(on) {
  try {
    if (on) sessionStorage.setItem(LOGIN_KEY, "1");
    else sessionStorage.removeItem(LOGIN_KEY);
  } catch {
    // Storage is blocked: the password is asked for again after a refresh.
  }
}

export function createId(length) {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

export const createRoomId = () => createId(12);

/** Identifies this browser, so the same participant gets their place back after a refresh. */
let ownId = ""; // keeps the id the same while the page is open, even when storage is blocked
export function deviceId() {
  ownId ||= readStore("device-id") || createId(20);
  writeStore("device-id", ownId);
  return ownId;
}

export const isValidRoomId = (id) => /^[A-Za-z0-9]{8,64}$/.test(id || "");

/** Every invite has its own link; without the token the interviewer's app lets nobody in. */
export const inviteLink = (roomId, token) =>
  `${window.location.origin}${window.location.pathname}?r=${roomId}&i=${token}`;

export const cleanName = (name, fallback = STR.utils.participant) => String(name || "").trim().slice(0, 60) || fallback;

export function formatDuration(seconds) {
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

/** Local date and time for file names: 2026-12-30-2159 */
export function fileStamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  const day = [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join("-");
  return `${day}-${pad(date.getHours())}${pad(date.getMinutes())}`;
}

/** In-app browsers often lack the clipboard API, so there is an older way too. */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.cssText = "position:fixed;opacity:0";
    document.body.append(area);
    area.select();
    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch {
      // Not supported: the caller shows the text instead.
    }
    area.remove();
    return copied;
  }
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  // Give the browser time to start the download, then free the memory.
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
