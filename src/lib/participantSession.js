import { ANSWER_TIMEOUT_MS, HOST_GRACE_MS, RETRY_MS } from "../config.js";
import { createMesh } from "./mesh.js";
import { deviceType } from "./device.js";
import { createScreenLinks, isScreenCall } from "./screenLinks.js";
import { createSignaling } from "./signaling.js";
import { deviceId } from "./utils.js";
import { closeWhenDead } from "./watchConnection.js";

/**
 * Participant ka session. Sirf interviewer ke data connection se aayi baat maanta hai.
 *
 * phase: connecting | offline (interviewer room mein nahi) | denied | requested | rejected |
 *        lobby | joined | reconnecting | closed (reason ke saath)
 */
export function createParticipantSession({ roomId, token, name, getOutgoingStream, handlers }) {
  const hostId = `hr-${roomId}`;
  let conn = null;
  let phase = "connecting";
  let media = { ready: false, mic: false, video: false, screen: false };
  let landscape = false; // my phone is held sideways
  let fit = "blur"; // how my phone video should look to others
  let closed = false;
  let redialTimer;
  let graceTimer;

  const mesh = createMesh({ getPeer: () => signaling.peer, getOutgoingStream, onStreams: handlers.onStreams });
  const screens = createScreenLinks({ getPeer: () => signaling.peer, onScreen: handlers.onScreen });
  const isInside = () => ["lobby", "joined", "reconnecting"].includes(phase);

  const join = () => send({ type: "join", token, name, device: deviceId(), deviceType: deviceType() });

  function closeMedia() {
    mesh.close();
    screens.close();
  }

  function setPhase(next, extra = {}) {
    phase = next;
    handlers.onState({ phase, ...extra });
  }

  function send(message) {
    if (conn?.open) conn.send(message);
  }

  function finish(reason) {
    if (closed) return;
    closed = true;
    clearTimeout(redialTimer);
    clearTimeout(graceTimer);
    closeMedia();
    setPhase("closed", { reason, members: [], recording: "", presenterId: "" });
    setTimeout(() => signaling.destroy(), 500); // "leave" message pahunchne ka time
  }

  function redialIn(ms) {
    clearTimeout(redialTimer);
    redialTimer = setTimeout(dial, ms);
  }

  // Interviewer ka connection toota. Baaki logon ki call chalti rehti hai aur hum retry karte hain.
  function onHostLost() {
    if (closed) return;
    if (isInside()) {
      if (phase !== "reconnecting") {
        setPhase("reconnecting");
        graceTimer = setTimeout(() => finish("lost"), HOST_GRACE_MS);
      }
    } else {
      setPhase("offline");
    }
    redialIn(RETRY_MS);
  }

  function dial() {
    if (closed || !signaling.peer.open) return; // signaling khulte hi onOpen dobara dial karega
    const old = conn;
    const next = signaling.peer.connect(hostId, { serialization: "json", reliable: true });
    conn = next;
    old?.close();
    if (!next) return redialIn(RETRY_MS);
    redialIn(ANSWER_TIMEOUT_MS);
    next.on("open", () => {
      if (next !== conn) return;
      clearTimeout(redialTimer);
      closeWhenDead(next);
      join();
    });
    next.on("data", (msg) => next === conn && !closed && msg && handleMessage(msg));
    next.on("close", () => next === conn && onHostLost());
  }

  function handleMessage(msg) {
    if (msg.type === "welcome") {
      clearTimeout(graceTimer);
      if (phase !== "reconnecting") setPhase("lobby");
      send({ type: "fit", mode: fit });
      send({ type: "orient", landscape });
      if (media.ready) send({ type: "media", ...media });
    } else if (msg.type === "meeting" && Array.isArray(msg.members)) {
      const selfId = signaling.peer.id;
      const inside = msg.members.some((m) => m.id === selfId);
      mesh.sync(msg.members, selfId);
      screens.sync(msg.members, selfId, msg.presenterId);
      setPhase(inside ? "joined" : "lobby", {
        status: msg.status,
        startedAt: msg.status === "ongoing" ? Date.now() - msg.elapsed : null,
        selfId,
        members: msg.members,
        recording: msg.recording || "",
        presenterId: msg.presenterId || "",
      });
    } else if (msg.type === "denied") {
      clearTimeout(graceTimer);
      closeMedia();
      setPhase("denied");
    } else if (msg.type === "rejected") {
      setPhase("rejected");
    } else if (msg.type === "approved") {
      token = msg.token;
      handlers.onToken(token);
      join();
    } else if (msg.type === "chat") {
      handlers.onChat(msg);
    } else if (msg.type === "closed") {
      finish(msg.reason);
    }
  }

  const signaling = createSignaling({
    onOpen: () => !conn?.open && dial(),
    // Ye error kisi participant ki call se bhi aa sakta hai; wo mesh khud sambhalta hai.
    onUnavailable: (message) => message.includes(hostId) && !conn?.open && onHostLost(),
    onUnsupported: () => finish("unsupported"),
    onCall: (call) => (isScreenCall(call) ? screens : mesh).receive(call),
    onConnection: (stranger) => stranger.close(), // data sirf interviewer se
  });

  return {
    requestAccess() {
      send({ type: "request" });
      setPhase("requested");
    },
    leave() {
      send({ type: "leave" });
      finish("left");
    },
    setMedia(next) {
      media = next;
      if (media.ready && isInside()) send({ type: "media", ...media });
    },
    setLandscape(value) {
      landscape = value;
      if (isInside()) send({ type: "orient", landscape });
    },
    setFit(mode) {
      fit = mode;
      if (isInside()) send({ type: "fit", mode });
    },
    sendChat: (text) => send({ type: "chat", text }),
    setScreen: screens.setLocal,
    replaceAudioTrack: mesh.replaceAudioTrack,
    destroy() {
      closed = true;
      clearTimeout(redialTimer);
      clearTimeout(graceTimer);
      closeMedia();
      signaling.destroy();
    },
  };
}
