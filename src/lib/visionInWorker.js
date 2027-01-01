/**
 * Opens one of MediaPipe's finders (ImageSegmenter, FaceLandmarker, ...) inside a module worker.
 * On the processor: preparing the graphics chip for this stops every video on the page for seconds.
 * base: address of the page. model: file in public/vision.
 */
let starter = null;

export async function openFinder(Finder, { base, model, options }) {
  const at = (file) => new URL(`vision/${file}`, base).href;
  const load = async (file) => {
    const response = await fetch(at(file));
    if (!response.ok) throw new Error(`${file} is missing (${response.status}).`);
    return response;
  };
  starter ??= load("wasm/vision_wasm_internal.js").then((r) => r.text());
  const [code, data] = await Promise.all([starter, load(model).then((r) => r.arrayBuffer())]);
  (0, eval)(code); // the library's own way needs importScripts, which this kind of worker does not have
  return Finder.createFromOptions(
    { wasmLoaderPath: "", wasmBinaryPath: at("wasm/vision_wasm_internal.wasm") },
    { baseOptions: { modelAssetBuffer: new Uint8Array(data), delegate: "CPU" }, canvas: new OffscreenCanvas(1, 1), runningMode: "VIDEO", ...options },
  );
}
