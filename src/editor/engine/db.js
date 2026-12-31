import { STR } from "../../strings.js";

/** Projects and media in this browser only: details in IndexedDB, big files in the browser's private file area (OPFS). */
let opening;
function open() {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("video-editor", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("media", { keyPath: "id" }).createIndex("owner", "owner");
      request.result.createObjectStore("projects", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch((err) => {
    opening = null;
    throw err;
  });
  return opening;
}

async function run(store, mode, action) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(store, mode);
    const request = action(transaction.objectStore(store));
    transaction.oncomplete = () => resolve(request?.result);
    transaction.onerror = transaction.onabort = () => reject(transaction.error || new Error(STR.db.theBrowserStorageIsFull));
  });
}

export const saveProject = (project) => run("projects", "readwrite", (s) => s.put({ ...project, updatedAt: Date.now() }));
export const loadProject = (id) => run("projects", "readonly", (s) => s.get(id));
export const listProjects = async () => (await run("projects", "readonly", (s) => s.getAll())).sort((a, b) => b.updatedAt - a.updatedAt);

export const saveMedia = (media) => run("media", "readwrite", (s) => s.put(media));
/** owner: "room-<id>" for call recordings, or a project id. */
export const listMedia = (owner) => run("media", "readonly", (s) => s.index("owner").getAll(owner));

export const listRoomMedia = () => run("media", "readonly", (s) => s.index("owner").getAll(IDBKeyRange.bound("room-", "room-\uffff")));

const folder = () => navigator.storage.getDirectory();
export async function mediaFile(media, key = "file") {
  if (media[key]) return (await (await folder()).getFileHandle(media[key])).getFile();
  return key === "file" ? media.blob : null;
}
export async function removeFile(name) {
  try {
    await (await folder()).removeEntry(name);
  } catch {
    // Already gone, or still open in another tab.
  }
}
export async function deleteMedia(media) {
  await run("media", "readwrite", (s) => s.delete(media.id));
  for (const key of ["file", "proxy"]) if (media[key]) await removeFile(media[key]);
}

/** Deletes a project and its media. Files already downloaded are not affected. */
export async function deleteProject(id) {
  for (const media of await listMedia(id)) await deleteMedia(media);
  await run("projects", "readwrite", (s) => s.delete(id));
}
