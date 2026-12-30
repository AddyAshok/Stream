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

export function createRoomId(length = 12) {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

export const isValidRoomId = (id) => /^[A-Za-z0-9]{8,64}$/.test(id || "");

export const candidateLink = (roomId) =>
  `${window.location.origin}${window.location.pathname}?r=${roomId}`;

export function formatDuration(seconds) {
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  return `${mm}:${ss}`;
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
