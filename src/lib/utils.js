// localStorage private mode ya block hone par throw kar sakta hai, isliye wrappers.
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

// Role ke hisaab se alag key, taaki ek hi browser mein test karne par naam mix na hon.
export const loadName = (role) => readStore(`name-${role}`);
export const saveName = (role, name) => writeStore(`name-${role}`, name);

// Host login sirf is tab ke liye yaad rehta hai (refresh par bacha rehta hai).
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
    // Storage block hai: refresh par password dobara poocha jayega.
  }
}

export function createId(length) {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

export const createRoomId = () => createId(12);

/** Is browser ki pehchaan: refresh ke baad wahi participant apni jagah wapas le sakta hai. */
export function deviceId() {
  const id = readStore("device-id") || createId(20);
  writeStore("device-id", id);
  return id;
}

export const isValidRoomId = (id) => /^[A-Za-z0-9]{8,64}$/.test(id || "");

/** Har invite ka apna link hota hai; token ke bina interviewer andar nahi aane deta. */
export const inviteLink = (roomId, token) =>
  `${window.location.origin}${window.location.pathname}?r=${roomId}&i=${token}`;

export const cleanName = (name, fallback = "Participant") => String(name || "").trim().slice(0, 60) || fallback;

export function formatDuration(seconds) {
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

/** Local date-time, file name ke liye: 2026-12-30_21-59-05 */
export function fileStamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  const day = [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join("-");
  return `${day}_${[date.getHours(), date.getMinutes(), date.getSeconds()].map(pad).join("-")}`;
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  // Browser ko download shuru karne ka time do, phir memory free karo.
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
