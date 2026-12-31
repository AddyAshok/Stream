import { STR } from "../../strings.js";

/** Promise-based calls to the editor worker, with progress and cancel. */
export function createWorkerClient() {
  let worker = null;
  let nextId = 1;
  const waiting = new Map();

  function start() {
    worker = new Worker(new URL("./editor.worker.js", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }) => {
      const call = waiting.get(data.id);
      if (!call) return;
      if ("progress" in data) return call.onProgress?.(data.progress, data.label);
      waiting.delete(data.id);
      if (data.error) call.reject(new Error(data.error));
      else call.resolve(data.result);
    };
    worker.onerror = (e) => {
      const error = new Error(e.message || STR.workerClient.theEditorStoppedWorkingPlease);
      waiting.forEach((call) => call.reject(error));
      waiting.clear();
      worker.terminate();
      worker = null; // the next call starts a fresh one
    };
  }

  return {
    call(type, args = {}, { onProgress, signal } = {}) {
      if (!worker) start();
      const id = nextId++;
      signal?.addEventListener("abort", () => worker?.postMessage({ cancel: id }));
      return new Promise((resolve, reject) => {
        waiting.set(id, { resolve, reject, onProgress });
        worker.postMessage({ id, type, ...args });
      });
    },
    close() {
      worker?.terminate();
      worker = null;
      waiting.clear();
    },
  };
}
