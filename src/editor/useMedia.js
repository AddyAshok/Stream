import { useCallback, useEffect, useRef, useState } from "react";
import { createId } from "../lib/utils.js";
import { deleteMedia, listMedia, mediaFile, saveMedia } from "./engine/db.js";
import { parseCube } from "./engine/grade.js";
import { STR } from "../strings.js";

const PROXY_FROM = 1200; // videos with a longer short side than this get a small preview copy

// Some systems give no type for files such as .mkv or .m4a, so the ending of the name decides then.
const ENDINGS = { lut: /\.cube$/i, video: /\.(mp4|m4v|mov|mkv|webm)$/i, audio: /\.(mp3|m4a|wav|aac|ogg|opus|flac)$/i, image: /\.(jpe?g|png|webp|gif|avif|bmp)$/i };
const kindOf = ({ name = "", type = "" }) => {
  if (ENDINGS.lut.test(name)) return "lut";
  const kind = type.split("/")[0];
  return ["video", "audio", "image"].includes(kind) ? kind : Object.keys(ENDINGS).find((k) => ENDINGS[k].test(name)) || kind;
};

/** The files of one project: add, read, preview copies and delete. */
export function useMedia({ projectId, clients, onError }) {
  const [media, setMedia] = useState([]);
  const [busy, setBusy] = useState([]); // [{ id, label, progress }]
  const list = useRef([]);

  const publish = useCallback((next) => {
    list.current = next;
    // Workers and the player get the full-quality file; only the preview <video> uses the small copy.
    const library = next.filter((m) => m.blob || m.mask || m.lut).map(({ url, fullUrl, thumb, ...m }) => m);
    clients.forEach((client) => client.call("library", { list: library }).catch((err) => onError(err.message)));
    setMedia(next);
  }, [clients, onError]);

  const withUrls = useCallback(async (record) => {
    if (record.kind === "lut" || record.kind === "mask") return record;
    const blob = await mediaFile(record);
    if (!blob) return { ...record, isMissing: true };
    const proxy = await mediaFile(record, "proxy").catch(() => null);
    const fullUrl = URL.createObjectURL(blob);
    return { ...record, blob, fullUrl, url: proxy ? URL.createObjectURL(proxy) : fullUrl };
  }, []);

  const put = useCallback(async (record) => {
    const { url, fullUrl, isMissing, ...stored } = record;
    if (stored.file) delete stored.blob; // the file area already has it
    await saveMedia(stored);
    const ready = await withUrls(stored);
    publish([...list.current.filter((m) => m.id !== record.id), ready]);
    return ready;
  }, [publish, withUrls]);

  const track = useCallback(async (label, action) => {
    const id = createId(6);
    setBusy((old) => [...old, { id, label, progress: 0 }]);
    const onProgress = (progress) => setBusy((old) => old.map((b) => (b.id === id ? { ...b, progress } : b)));
    try {
      return await action(onProgress);
    } finally {
      setBusy((old) => old.filter((b) => b.id !== id));
    }
  }, []);

  const makeProxy = useCallback((record) =>
    track(STR.useMedia.makingAPreviewCopyOf(record.name), async (onProgress) => {
      const { file } = await clients[1].call("convert", { blob: record.blob, name: `proxy-${record.id}.mp4`, proxy: true }, { onProgress });
      if (file) await put({ ...record, proxy: file });
    }).catch((err) => onError(STR.useMedia.noPreviewCopyWasMade(err.message))), [clients, onError, put, track]);

  /** Reads a file and adds it. Returns the media record, or null after showing an error. */
  const add = useCallback(async (blob, { name = blob?.name, kind = kindOf({ name, type: blob.type }), ...extra } = {}) => {
    try {
      const record = { id: createId(12), owner: projectId, name, kind, blob, addedAt: Date.now(), ...extra };
      if (kind === "lut") return await put({ ...record, blob: null, lut: parseCube(await blob.text()) });
      if (kind === "image" || kind === "mask") return await put(record);
      if (kind !== "video" && kind !== "audio") throw new Error(STR.useMedia.useAVideoSoundImage);
      const ready = await track(STR.useMedia.reading(name), async (onProgress) => {
        if (extra.isRecording) {
          // Browser recordings have no index, so jumping around in them is slow or impossible.
          const { file, blob: rebuilt } = await clients[1].call("convert", { blob, name: `media-${record.id}.mp4` }, { onProgress: (p) => onProgress(p / 2) });
          Object.assign(record, { file, blob: rebuilt });
          if (file) record.blob = await mediaFile(record);
        }
        const details = await clients[1].call("inspect", { blob: record.blob }, { onProgress: (p) => onProgress(extra.isRecording ? 0.5 + p / 2 : p) });
        return put({ ...record, ...details, kind: details.width ? "video" : "audio" });
      });
      if (Math.min(ready.width || 0, ready.height || 0) > PROXY_FROM) makeProxy(ready);
      return ready;
    } catch (err) {
      onError(`${name}: ${err.message}`);
      return null;
    }
  }, [clients, makeProxy, onError, projectId, put, track]);

  const remove = useCallback(async (record) => {
    await deleteMedia(record);
    publish(list.current.filter((m) => m.id !== record.id));
  }, [publish]);

  const load = useCallback(async () => publish(await Promise.all((await listMedia(projectId)).map(withUrls))), [projectId, publish, withUrls]);
  useEffect(() => () => list.current.forEach((m) => [m.url, m.fullUrl].forEach((u) => u && URL.revokeObjectURL(u))), []);

  return { media, busy, add, put, remove, load, makeProxy, track };
}
