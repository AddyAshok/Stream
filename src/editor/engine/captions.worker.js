import { pipeline } from "@huggingface/transformers";

/** Speech to text on this device (Whisper). Only the model is downloaded; the sound is never sent anywhere. */
let loading;
self.onmessage = async ({ data: { audio, model, language, id } }) => {
  try {
    loading ??= pipeline("automatic-speech-recognition", `onnx-community/whisper-${model}_timestamped`, {
      dtype: "q8",
      device: "wasm",
      progress_callback: (p) => p.status === "progress" && /decoder/.test(p.file) && self.postMessage({ loading: p.progress / 100 }),
    });
    const recognise = await loading;
    const result = await recognise(audio, { return_timestamps: "word", language: language || undefined, task: "transcribe" });
    self.postMessage({ id, words: result.chunks.map((c) => ({ text: c.text.trim(), from: c.timestamp[0], to: c.timestamp[1] ?? c.timestamp[0] + 0.3 })).filter((w) => w.text) });
  } catch (err) {
    loading = undefined;
    self.postMessage({ id, error: err.message || String(err) });
  }
};
