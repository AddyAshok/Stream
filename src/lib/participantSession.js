import { arFilterOf, cleanLevel } from "../features/ar/list.js";
import { cleanLookAccess } from "../features/looks/list.js";
import { cleanShared } from "../features/layout/rules.js";
import { roomLink } from "../features/invites/links.js";
import { cleanAllowed } from "../features/reactions/rules.js";
import { HOST_GRACE_MS, JOIN_ATTEMPTS, JOIN_TIMEOUT_MS, RETRY_MS } from "../config.js";
import { isStrongComputer } from "./callQuality.js";
import { createMesh } from "./mesh.js";
import { deviceType } from "./device.js";
import { candidateTypes, logJoin } from "./joinLog.js";
import { createRelayReceiver, isRelayCall } from "./relay.js";
import { createScreenLinks, isScreenCall } from "./screenLinks.js";
import { createSignaling } from "./signaling.js";
import { deviceId } from "./utils.js";
import { closeWhenDead } from "./watchConnection.js";

const GRACE_STEP_MS = 2000;
const QUICK_REDIAL_MS = 500;
const cleanChosen = (chosen) => (arFilterOf(chosen?.id) ? { id: chosen.id, level: cleanLevel(chosen.level) } : null);

/**
 * A participant's session. It trusts only what comes over the interviewer's data connection.
 *
 * phase: connecting (problem: why the last attempt failed) | failed (waits for retry) | offline (interviewer not in the room) | denied | requested | rejected |
 *        lobby | joined | reconnecting | closed (with a reason)
 */
export function createParticipantSession({ roomId, token, name, getOutgoingStream, handlers }) {
  const hostId = `hr-${roomId}`;
  let conn = null;
  let phase = "connecting";
  let media = { ready: false, mic: false, video: false, screen: "" };
  let hd = isStrongComputer(); // I can show 1080p; see callQuality.js
  let ar = null; // { id, level }, like filter
  let looks = {}; // pack -> { id, level }, like filter
  let background = ""; // like filter
  let filter = ""; // the one I chose; the interviewer's app decides if I get it
  let landscape = false; // my phone is held sideways
  let fit = "blur"; // how my phone video should look to others
  let closed = false;
  let attempt = 1;
  let isPaused = false; // gave up; waits for retry() or for the internet to come back
  let redialTimer;
  let graceTimer;
  let slowTimer;

  const relay = createRelayReceiver({ hostId, send: (msg) => send(msg), onStreams: handlers.onStreams, onScreens: handlers.onScreens });
  const mesh = createMesh({ getPeer: () => signaling.peer, getOutgoingStream, onStreams: relay.setDirect, onTooMuch: () => {
    if (!hd) return;
    hd = false;
    sendMedia();
  } });
  const screens = createScreenLinks({ getPeer: () => signaling.peer, onScreens: relay.setDirectScreens });
  const isInside = () => ["lobby", "joined", "reconnecting"].includes(phase);

  const join = () => send({ type: "join", token, name, device: deviceId(), deviceType: deviceType() });

  function closeMedia() {
    mesh.close();
    screens.close();
    relay.close();
  }

  function setPhase(next, extra = {}) {
    phase = next;
    handlers.onState({ phase, ...extra });
  }

  function send(message) {
    if (conn?.open) conn.send(message);
  }

  function sendMedia() {
    if (media.ready) send({ type: "media", ...media, hd });
  }

  function finish(reason) {
    if (closed) return;
    closed = true;
    logJoin("room", `closed: ${reason}`);
    window.removeEventListener("online", onOnline);
    clearTimeout(redialTimer);
    clearInterval(graceTimer);
    closeMedia();
    setPhase("closed", { reason, members: [], recording: "" });
    setTimeout(() => signaling.destroy(), 500); // time for the "leave" message to arrive
  }

  function redialIn(ms) {
    clearTimeout(redialTimer);
    redialTimer = setTimeout(dial, ms);
  }

  function dropConn() {
    const old = conn;
    conn = null; // first, so its "close" event is ignored
    old?.close();
  }

  /** One attempt failed. problem: signaling (no server) | ice (network blocks us) | reply (no answer from the app). */
  function fail(problem, detail) {
    if (closed || isPaused) return;
    if (problem !== "signaling") logJoin(problem, `FAILED: ${detail}`);
    if (isInside()) return problem !== "signaling" && redialIn(RETRY_MS); // HOST_GRACE_MS decides
    dropConn();
    clearTimeout(redialTimer);
    attempt += 1;
    if (attempt > JOIN_ATTEMPTS) {
      isPaused = true;
      signaling.pause();
      return setPhase("failed", { problem });
    }
    setPhase("connecting", { problem, attempt });
    if (problem !== "signaling") redialIn(1000 * 2 ** (attempt - 2));
  }

  /** After 15 seconds say what we are stuck on, even if a slow attempt is still running. */
  function watchSlowness() {
    clearTimeout(slowTimer);
    slowTimer = setTimeout(() => {
      if (closed || phase !== "connecting" || attempt > 1) return;
      const problem = !signaling.peer?.open ? "signaling" : conn?.peerConnection?.remoteDescription && !conn.open ? "ice" : "reply";
      logJoin(problem, "slow: still trying after 15 seconds");
      setPhase("connecting", { problem, attempt });
    }, JOIN_TIMEOUT_MS);
  }

  function retry() {
    if (closed) return;
    watchSlowness();
    isPaused = false;
    attempt = 1;
    logJoin("room", "retry");
    setPhase("connecting", { problem: "", attempt });
    dropConn();
    clearTimeout(redialTimer);
    if (signaling.peer?.open) dial();
    else signaling.restart();
  }
  const onOnline = () => isPaused && retry();
  window.addEventListener("online", onOnline);

  // The interviewer's connection broke. The call with the others goes on while we retry.
  function onHostLost() {
    if (closed) return;
    if (isInside()) {
      if (phase !== "reconnecting") {
        logJoin("room", "lost the interviewer");
        setPhase("reconnecting");
        // Only time in which the host is missing counts. While my own internet is down, keep trying.
        let missingMs = 0;
        clearInterval(graceTimer);
        graceTimer = setInterval(() => {
          if (!navigator.onLine || !signaling.peer?.open) missingMs = 0;
          else if ((missingMs += GRACE_STEP_MS) >= HOST_GRACE_MS) finish("lost");
        }, GRACE_STEP_MS);
        return redialIn(QUICK_REDIAL_MS);
      }
    } else {
      if (phase !== "offline") logJoin("room", "the interviewer is not in the room yet");
      attempt = 1;
      setPhase("offline", { problem: "", attempt });
    }
    redialIn(RETRY_MS);
  }

  const describe = ({ peerConnection: pc }) =>
    `mine: ${candidateTypes(pc?.localDescription)}, theirs: ${candidateTypes(pc?.remoteDescription)}, state: ${pc?.iceConnectionState}`;

  /** PeerJS says nothing when a connection never opens, so every attempt has its own time limit. */
  function onTimeout(next) {
    if (next !== conn) return;
    if (next.open) fail("reply", "connected, but no answer from the interviewer's app");
    else if (next.peerConnection?.remoteDescription) fail("ice", describe(next));
    else {
      logJoin("room", "the interviewer's device does not answer");
      dropConn();
      if (isInside()) signaling.refresh(); // my own connection to the server may be dead
      onHostLost();
    }
  }

  function dial() {
    if (closed || isPaused || !signaling.peer?.open) return; // onOpen dials again as soon as signaling is up
    dropConn();
    const next = signaling.peer.connect(hostId, { serialization: "json", reliable: true });
    if (!next) return redialIn(RETRY_MS);
    conn = next;
    const limit = () => {
      clearTimeout(redialTimer);
      redialTimer = setTimeout(() => onTimeout(next), JOIN_TIMEOUT_MS);
    };
    limit();
    next.on("open", () => {
      if (next !== conn) return;
      logJoin("ice", "connected to the interviewer");
      limit();
      closeWhenDead(next);
      join();
    });
    next.on("data", (msg) => {
      if (next !== conn || closed || !msg) return;
      clearTimeout(redialTimer);
      attempt = 1;
      handleMessage(msg);
    });
    next.on("close", () => next === conn && onHostLost());
    next.on("error", () => next === conn && !next.open && next.peerConnection?.iceConnectionState === "failed" && fail("ice", describe(next)));
  }

  let inviteAccess = { canInvite: false, link: "" }; // only about me

  function handleMessage(msg) {
    if (msg.type === "welcome") {
      clearInterval(graceTimer);
      logJoin("room", "accepted by the interviewer");
      if (phase !== "reconnecting") setPhase("lobby");
      send({ type: "fit", mode: fit });
      send({ type: "orient", landscape });
      sendMedia();
    } else if (msg.type === "meeting" && Array.isArray(msg.members)) {
      const selfId = signaling.peer.id;
      const inside = msg.members.some((m) => m.id === selfId);
      const canFilter = inside && msg.canFilter === true;
      const mine = msg.members.find((m) => m.id === selfId);
      if (inside && !canFilter) filter = "";
      else if (inside && filter && phase !== "joined" && !mine.filter) send({ type: "filter", id: filter }); // after a lost connection
      const arAccess = { isOff: msg.ar?.isOff === true, isHeld: msg.ar?.isHeld === true, max: cleanLevel(msg.ar?.max ?? 100), chosen: cleanChosen(msg.ar?.chosen) };
      if (inside && (!canFilter || arAccess.isOff)) ar = null;
      else if (inside && ar && phase !== "joined" && !arAccess.chosen) send({ type: "ar", ...ar });
      const lookAccess = cleanLookAccess(msg.looks);
      if (inside && !canFilter) looks = {};
      else if (inside && phase !== "joined") for (const [pack, look] of Object.entries(looks)) if (look && !lookAccess.chosen[pack]) send({ type: "look", pack, ...look });
      const backgroundAccess = { canUse: inside && msg.background?.canUse === true, isHeld: msg.background?.isHeld === true, chosen: String(msg.background?.chosen || "") };
      if (inside && !backgroundAccess.canUse) background = "";
      else if (inside && background && phase !== "joined" && !backgroundAccess.chosen) send({ type: "background", id: background });
      mesh.sync(msg.members, selfId);
      screens.sync(msg.members, selfId);
      relay.sync(msg.members, selfId);
      const canInvite = inside && msg.canInvite === true;
      if (canInvite !== inviteAccess.canInvite) inviteAccess = { canInvite, link: "" };
      setPhase(inside ? "joined" : "lobby", {
        inviteAccess,
        filterAccess: { canUse: canFilter },
        arAccess,
        lookAccess,
        backgroundAccess,
        status: msg.status,
        startedAt: msg.status === "ongoing" ? Date.now() - msg.elapsed : null,
        selfId,
        members: msg.members,
        recording: msg.recording || "",
        layout: cleanShared(msg.layout),
        reactions: cleanAllowed(msg.reactions),
      });
    } else if (msg.type === "denied") {
      clearInterval(graceTimer);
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
    } else if (msg.type === "invite-link") {
      inviteAccess = { canInvite: Boolean(msg.room), link: msg.room ? roomLink(roomId) : "" };
      handlers.onState({ inviteAccess });
    } else if (msg.type === "reaction") {
      handlers.onReaction(msg);
    } else if (msg.type === "special") {
      handlers.onSpecial(msg);
    } else if (msg.type === "closed") {
      finish(msg.reason);
    }
  }

  const signaling = createSignaling({
    onOpen: () => !conn?.open && dial(),
    onFail: (reason) => !conn?.open && fail("signaling", reason),
    // This error can also come from a call to a participant; the mesh handles that itself.
    onUnavailable: (message) => message.includes(hostId) && !conn?.open && onHostLost(),
    onUnsupported: () => finish("unsupported"),
    onCall: (call) => (isRelayCall(call) ? relay : isScreenCall(call) ? screens : mesh).receive(call),
    onConnection: (stranger) => stranger.close(), // data only from the interviewer
  });

  watchSlowness();

  return {
    retry,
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
      if (isInside()) sendMedia();
    },
    setLandscape(value) {
      landscape = value;
      if (isInside()) send({ type: "orient", landscape });
    },
    setFit(mode) {
      fit = mode;
      if (isInside()) send({ type: "fit", mode });
    },
    setFilter(id) {
      filter = id;
      send({ type: "filter", id });
    },
    setAr(id, level) {
      ar = id ? { id, level } : null;
      send({ type: "ar", id, level });
    },
    setLook(pack, id, level) {
      looks = { ...looks, [pack]: id ? { id, level } : null };
      send({ type: "look", pack, id, level });
    },
    setBackground(id) {
      background = id;
      send({ type: "background", id });
    },
    sendChat: (text) => send({ type: "chat", text }),
    askInviteLink: () => send({ type: "invite", action: "link" }),
    recordInvite: (channel) => send({ type: "invite", action: channel }), // never the number or address
    sendReaction(emoji) {
      send({ type: "reaction", emoji });
      handlers.onReaction({ emoji, name });
    },
    setScreen: screens.setLocal,
    replaceTrack: mesh.replaceTrack,
    getLinks: async () => ({ ...(await mesh.links()), ...(await relay.links()) }),
    destroy() {
      closed = true;
      clearTimeout(slowTimer);
      window.removeEventListener("online", onOnline);
      clearTimeout(redialTimer);
      clearInterval(graceTimer);
      closeMedia();
      signaling.destroy();
    },
  };
}
