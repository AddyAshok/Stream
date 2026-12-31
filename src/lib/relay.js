import { ANSWER_TIMEOUT_MS, NO_REPLY_MS, RELAY_AFTER_MS, RELAY_VIDEO, RETRY_MS } from "../config.js";
import { describeLink } from "./linkStats.js";
import { logJoin } from "./joinLog.js";
import { preferVideoCodecs } from "./videoQuality.js";

export const isRelayCall = (call) => call.metadata?.kind === "relay";
// A source is a person's id, or "screen:" and the id of the person sharing it.
const SCREEN = "screen:";
const screenOf = (id) => SCREEN + id;
const isScreen = (source) => source.startsWith(SCREEN);

/**
 * Some networks do not let two participants connect to each other, although both reach the
 * interviewer. Then the interviewer's app passes on the video and sound it receives anyway.
 *
 * Interviewer side: one extra one-way call per person who cannot be reached directly.
 */
export function createRelaySender({ getPeer }) {
  const wanted = new Map(); // "viewer|source" -> { viewer, seq, source }
  const links = new Map(); // same key -> { call, seq, stream, timer }
  let now = { members: [], streams: {}, screens: {} };

  function drop(key) {
    const link = links.get(key);
    if (!link) return;
    links.delete(key); // first, so the "close" event does not trigger a retry
    clearTimeout(link.timer);
    link.call?.close();
  }

  async function tune({ call }) {
    const sender = call?.peerConnection?.getSenders().find((s) => s.track?.kind === "video");
    const params = sender?.getParameters();
    if (!params?.encodings?.length) return;
    const { bitrate, shrink, fps } = RELAY_VIDEO.find((step) => links.size <= step.upTo);
    Object.assign(params.encodings[0], { maxBitrate: bitrate, scaleResolutionDownBy: isScreen(call.metadata.source) ? 1 : shrink, maxFramerate: fps });
    await sender.setParameters(params).catch((err) => console.warn("Could not set the relay's quality:", err));
  }

  function dial(key, { viewer, seq, source }, stream) {
    drop(key);
    const call = getPeer()?.call(viewer, stream, { metadata: { kind: "relay", source }, sdpTransform: preferVideoCodecs });
    const link = { call, seq, stream };
    links.set(key, link);
    const retryIn = (ms) => {
      clearTimeout(link.timer);
      link.timer = setTimeout(() => {
        if (links.get(key) !== link) return;
        drop(key);
        update();
      }, ms);
    };
    if (!call) return retryIn(RETRY_MS); // signaling is reconnecting
    // Called again soon when nobody replies; an answered call gets longer to connect.
    retryIn(ANSWER_TIMEOUT_MS);
    setTimeout(() => links.get(key) === link && !call.peerConnection?.remoteDescription && retryIn(0), NO_REPLY_MS);
    const onLost = () => links.get(key) === link && retryIn(RETRY_MS);
    call.on("close", onLost);
    call.on("error", onLost);
    const pc = call.peerConnection;
    pc?.addEventListener("connectionstatechange", () => {
      if (pc.connectionState !== "connected") return;
      clearTimeout(link.timer);
      links.forEach(tune);
    });
  }

  /** The source reconnected to us: swap the tracks, the viewer's call goes on. */
  function swap(link, stream) {
    link.stream = stream;
    for (const sender of link.call?.peerConnection?.getSenders() || []) {
      const track = stream.getTracks().find((t) => t.kind === sender.track?.kind);
      if (track) sender.replaceTrack(track).catch(() => {});
    }
  }

  function update() {
    const isHere = (id, seq) => now.members.some((m) => m.id === id && (seq === undefined || m.seq === seq));
    for (const [key, want] of [...wanted]) {
      const isSourceHere = isScreen(want.source) ? now.members.some((m) => m.screen && screenOf(m.id) === want.source) : isHere(want.source);
      if (!isHere(want.viewer, want.seq) || !isSourceHere) {
        wanted.delete(key);
        drop(key);
        continue;
      }
      const stream = isScreen(want.source) ? now.screens[want.source.slice(SCREEN.length)] : now.streams[want.source];
      const link = links.get(key);
      if (!stream) continue; // comes with the next update
      // A screen may come without sound, so its tracks cannot always be swapped.
      if (!link || (isScreen(want.source) && link.stream !== stream)) dial(key, want, stream);
      else if (link.stream !== stream) swap(link, stream);
    }
    links.forEach(tune);
  }

  return {
    /** A participant (viewer) asks for, or no longer needs, someone's video and sound. */
    want(viewer, seq, source, isOn) {
      const key = `${viewer}|${source}`;
      if (isOn && source !== viewer && source !== screenOf(viewer)) wanted.set(key, { viewer, seq, source });
      else {
        wanted.delete(key);
        drop(key);
      }
      update();
    },
    /** Patch of { members, streams, screens }. */
    sync(patch) {
      now = { ...now, ...patch };
      update();
    },
    close() {
      wanted.clear();
      [...links.keys()].forEach(drop);
    },
  };
}

/**
 * Participant side. Shows the direct connection when there is one; when it takes longer than
 * RELAY_AFTER_MS, asks the interviewer's app and uses that until the direct one works.
 */
export function createRelayReceiver({ hostId, send, onStreams, onScreens }) {
  const helped = new Map(); // source -> { timer, call, stream }
  let direct = {}; // id -> stream, connected ones only
  let directScreens = {}; // presenter id -> stream
  let needed = [];
  let ownSeq;

  function publish() {
    const relayed = [...helped].filter(([, h]) => h.stream);
    const people = relayed.filter(([source]) => !isScreen(source)).map(([id, h]) => [id, h.stream]);
    const screens = relayed.filter(([source]) => isScreen(source)).map(([source, h]) => [source.slice(SCREEN.length), h.stream]);
    onStreams({ ...Object.fromEntries(people), ...direct });
    onScreens({ ...Object.fromEntries(screens), ...directScreens });
  }

  function release(source, tellHost) {
    const help = helped.get(source);
    if (!help) return;
    helped.delete(source);
    clearTimeout(help.timer);
    help.call?.close();
    if (tellHost && help.isAsked) send({ type: "relay", source, on: false });
  }

  function update() {
    const missing = needed.filter((id) => !(isScreen(id) ? directScreens[id.slice(SCREEN.length)] : direct[id]));
    [...helped.keys()].forEach((id) => !missing.includes(id) && release(id, true));
    for (const source of missing) {
      if (helped.has(source)) continue;
      const help = { stream: null, call: null, isAsked: false };
      help.timer = setTimeout(() => {
        logJoin("media", "no direct connection to someone, using the interviewer's app instead");
        help.isAsked = true;
        send({ type: "relay", source, on: true });
      }, RELAY_AFTER_MS);
      helped.set(source, help);
    }
    publish();
  }

  return {
    setDirect(streams) {
      direct = streams;
      update();
    },
    setDirectScreens(screens) {
      directScreens = screens;
      update();
    },
    sync(members, selfId) {
      const self = members.find((m) => m.id === selfId);
      if (self?.seq !== ownSeq) [...helped.keys()].forEach((id) => release(id, false)); // the interviewer's app starts fresh
      ownSeq = self?.seq;
      const others = self ? members.filter((m) => m.id !== selfId && m.id !== hostId) : [];
      needed = [...others.map((m) => m.id), ...others.filter((m) => m.screen).map((m) => screenOf(m.id))];
      update();
    },
    receive(call) {
      const help = call.peer === hostId && helped.get(call.metadata.source);
      if (!help) return call.close();
      const old = help.call;
      help.call = call;
      old?.close();
      const isCurrent = () => help.call === call;
      call.on("stream", (stream) => {
        if (!isCurrent()) return;
        help.stream = stream;
        publish();
      });
      call.on("close", () => {
        if (!isCurrent()) return;
        help.call = null;
        help.stream = null;
        publish();
      });
      call.answer();
    },
    /** For the debug panel. */
    links: async () => Object.fromEntries(await Promise.all([...helped].filter(([, h]) => h.stream).map(async ([id, h]) => [id, await describeLink(h.call, "through interviewer")]))),
    close() {
      needed = [];
      direct = {};
      directScreens = {};
      update();
    },
  };
}
