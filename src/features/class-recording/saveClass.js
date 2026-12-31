import { saveMedia, saveProject } from "../../editor/engine/db.js";
import { createProject } from "../../editor/engine/model.js";
import { createId } from "../../lib/utils.js";
import { STR } from "./strings.js";

const MAX_REWRITE = 1_000_000_000; // larger files would not fit in memory

/** Browsers record without a length or index, so players cannot jump in the file. Adds them without encoding again. */
export async function withLength(blob) {
  if (blob.size > MAX_REWRITE) return blob;
  try {
    const { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output, WebMOutputFormat } = await import("mediabunny");
    const output = new Output({ format: blob.type === "video/mp4" ? new Mp4OutputFormat({ fastStart: "in-memory" }) : new WebMOutputFormat(), target: new BufferTarget() });
    const conversion = await Conversion.init({ input: new Input({ source: new BlobSource(blob), formats: ALL_FORMATS }), output });
    if (!conversion.isValid || conversion.discardedTracks.length) return blob;
    await conversion.execute();
    return new Blob([output.target.buffer], { type: blob.type });
  } catch (err) {
    console.warn("The recording keeps its original form:", err);
    return blob;
  }
}

/** { fps, hasSound } of a recording. fps: only with skip, the seconds at the start to leave out. */
export async function inspect(blob, skip = 0) {
  try {
    const { ALL_FORMATS, BlobSource, EncodedPacketSink, Input } = await import("mediabunny");
    const input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS });
    const [video, audio] = [await input.getPrimaryVideoTrack(), await input.getPrimaryAudioTrack()];
    const hasSound = Boolean(audio && (await new EncodedPacketSink(audio).getFirstPacket()));
    if (!skip || !video) return { fps: 0, hasSound };
    const times = [];
    for await (const packet of new EncodedPacketSink(video).packets()) times.push(packet.timestamp);
    const part = times.filter((time) => time >= skip);
    return { fps: part.length > 1 ? (part.length - 1) / (part.at(-1) - part[0]) : 0, hasSound };
  } catch (err) {
    console.warn("The recording could not be checked:", err);
    return { fps: 0, hasSound: false };
  }
}

/** Copies the class to the editor's storage in this browser and returns the editor's address. */
export async function createClassProject(blob, name) {
  const id = `class${createId(7)}`;
  await saveMedia({ id: createId(12), owner: `room-${id}`, kind: "video", name, format: "16:9", blob, addedAt: Date.now() });
  const project = { ...createProject(STR.project(new Date().toLocaleDateString()), "youtube"), fromRoom: id };
  await saveProject(project);
  return `?edit=${project.id}`;
}
