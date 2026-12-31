/**
 * Keeps every finished second of a recording in this browser, so a class is not lost when the tab
 * is closed or the computer stops. A backup only: when it fails, the recording goes on.
 */
const LOCK = "class-recording";
let database;
let giveUpLock = null;

function open() {
  return (database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("class-recording", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("chunks", { autoIncrement: true });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }));
}

async function run(mode, action) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("chunks", mode);
    const request = action(transaction.objectStore("chunks"));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
  });
}
const quietly = (work) => work.catch((err) => console.warn("Class backup:", err));

export const clearBackup = () => quietly(run("readwrite", (store) => store.clear()));

/** Returns add(chunk). name: of the file. */
export function startBackup(name) {
  // Held while this page is open, so another tab does not offer to restore a class that is still running.
  if (!giveUpLock) navigator.locks?.request(LOCK, { ifAvailable: true }, (lock) => lock && new Promise((resolve) => (giveUpLock = resolve))).catch(() => {});
  let isFull = false;
  let last = clearBackup().then(() => quietly(run("readwrite", (store) => store.add({ name }))));
  return (chunk) => {
    last = last.then(() => !isFull && run("readwrite", (store) => store.add({ chunk }))).catch((err) => {
      isFull = true; // chunks after a missing one would be useless
      console.warn("Class backup stopped:", err);
    });
  };
}

/** The class that was not saved last time: { blob, name }, or null. */
export async function findBackup() {
  try {
    if (navigator.locks && (await navigator.locks.query()).held.some(({ name }) => name === LOCK)) return null;
    const [first, ...rest] = await run("readonly", (store) => store.getAll());
    if (!first?.name || !rest.length) return null;
    return { name: first.name, blob: new Blob(rest.map(({ chunk }) => chunk), { type: `video/${first.name.split(".").pop()}` }) };
  } catch (err) {
    console.warn("Class backup:", err);
    return null;
  }
}
