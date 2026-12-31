import { JOIN_TIMEOUT_MS, MAX_CHAT_LENGTH, MAX_PARTICIPANTS } from "../config.js";
import { createMesh } from "./mesh.js";
import { loadRoom, saveRoom } from "./roomStore.js";
import { deviceType } from "./device.js";
import { createRelaySender } from "./relay.js";
import { createScreenLinks, isScreenCall } from "./screenLinks.js";
import { createSignaling } from "./signaling.js";
import { cleanFit } from "./tileLook.js";
import { closeWhenDead } from "./watchConnection.js";
import { cleanName, createId } from "./utils.js";

/**
 * Interviewer ka session: meeting ka "server". Saare permission faisle yahin hote hain.
 * Participant sirf request bhejta hai; status, member list, mute aur chat yahin se sabko jaate hain.
 *
 * Participant -> host: join, request, media, chat, relay, leave
 * Host -> participant: welcome, denied, rejected, approved, meeting, chat, closed
 */
export function createHostSession({ roomId, name, getOutgoingStream, handlers }) {
  const selfId = `hr-${roomId}`;
  const room = loadRoom(roomId);
  const clients = new Set(); // { conn, id, token, device, deviceType, name, ready, mic, video, screen, seq, requested }
  let online = false;
  let recording = ""; // "16:9", "9:16", "both" or nothing
  let presenterId = ""; // whoever is sharing a screen; one person at a time

  // Time par based seq host ke refresh ke baad bhi hamesha badhta hi hai.
  let lastSeq = 0;
  const nextSeq = () => (lastSeq = Math.max(lastSeq + 1, Date.now()));
  const self = {
    id: selfId,
    name,
    isHost: true,
    deviceType: deviceType(),
    fit: "blur",
    landscape: false, // phone held sideways
    ready: false,
    mic: true,
    video: true,
    screen: false,
    hostMuted: false,
    seq: nextSeq(),
  };

  // Passes people on to participants who cannot reach each other directly.
  const relay = createRelaySender({ getPeer: () => signaling.peer });
  const mesh = createMesh({ getPeer: () => signaling.peer, getOutgoingStream, onStreams: (streams) => {
    relay.sync({ streams });
    handlers.onStreams(streams);
  } });
  const screens = createScreenLinks({ getPeer: () => signaling.peer, onScreen: (screen) => {
    relay.sync({ screen });
    handlers.onScreen(screen);
  } });

  // ---- State ----

  const findInvite = (token) => room.invites.find((i) => i.token === token);
  const joined = () => [...clients].filter((c) => c.seq).sort((a, b) => a.seq - b.seq);
  const memberList = () => [
    self,
    ...joined().map((c) => ({ ...c, isHost: false, hostMuted: Boolean(findInvite(c.token)?.hostMuted) })),
  ].map(({ id, name, isHost, deviceType: type, fit, landscape, mic, video, hostMuted, seq }) => ({
    id, name, isHost, deviceType: type, fit: cleanFit(fit), landscape: landscape === true, mic, video, hostMuted, seq,
  }));

  function send(client, message) {
    if (client.conn.open) client.conn.send(message);
  }

  /** Har badlav ke baad: save karo, sabko bhejo, connections aur UI update karo. */
  function publish() {
    saveRoom(roomId, room);
    const members = memberList();
    if (!members.some((m) => m.id === presenterId)) presenterId = "";
    const meeting = {
      type: "meeting",
      status: room.status,
      elapsed: room.startedAt ? Date.now() - room.startedAt : 0,
      recording,
      presenterId,
    };
    for (const c of clients) {
      // Lobby wale ko member list nahi milti, isliye wo kisi se jud nahi sakta.
      if (c.token) send(c, { ...meeting, members: c.seq ? members : [] });
    }
    if (room.status === "ongoing" && self.ready) {
      mesh.sync(members, selfId);
      screens.sync(members, selfId, presenterId);
      relay.sync({ members, presenterId });
    }
    handlers.onState({
      phase: online ? "joined" : "connecting",
      status: room.status,
      startedAt: room.startedAt,
      selfId,
      members,
      recording,
      presenterId,
      invites: room.invites.map((invite) => {
        const client = [...clients].find((c) => c.token === invite.token);
        return { ...invite, state: client ? (client.seq ? "joined" : "lobby") : "offline" };
      }),
      requests: [...clients].filter((c) => c.requested).map(({ id, name }) => ({ id, name })),
    });
  }

  function close(client, reason) {
    clients.delete(client);
    send(client, { type: "closed", reason });
    setTimeout(() => client.conn.close(), 500); // message pahunchne ka time
  }

  // ---- Access rules ----

  const isFull = () => joined().length + 1 >= MAX_PARTICIPANTS;

  /** Andar aane ka akela raasta: invited + meeting ongoing + jagah khaali. */
  function admit(client) {
    if (room.status !== "ongoing" || !self.ready) return;
    if (!client.token || !client.ready || client.seq) return;
    if (isFull()) close(client, "full");
    else client.seq = nextSeq();
  }

  function handleJoin(client, msg) {
    if (client.token) return;
    client.name = cleanName(msg.name);
    client.device = String(msg.device || "");
    client.deviceType = msg.deviceType === "mobile" ? "mobile" : "desktop";
    if (room.status === "ended") return close(client, "ended");
    const invite = findInvite(String(msg.token || ""));
    if (!invite) return send(client, { type: "denied" });

    // Ek invite = ek insaan. Usi browser se dobara aaye to purana connection hatao.
    const existing = [...clients].find((c) => c.token === invite.token);
    if (existing && existing.device !== client.device) return close(client, "in-use");
    if (existing) close(existing, "replaced");
    if (room.status === "ongoing" && isFull()) return close(client, "full");
    client.token = invite.token;
    client.requested = false;
    send(client, { type: "welcome" });
  }

  /** First come, first served. Only someone inside the meeting can present. */
  function updatePresenter(person) {
    if (!person.screen && presenterId === person.id) presenterId = "";
    if (person.screen && person.seq && !presenterId && room.status === "ongoing") presenterId = person.id;
  }

  function relayChat(from, text) {
    const message = {
      type: "chat",
      name: from.name,
      text: String(text ?? "").slice(0, MAX_CHAT_LENGTH),
      time: new Date().toISOString(),
    };
    joined().forEach((c) => c !== from && send(c, message));
    if (from !== self) handlers.onChat(message);
  }

  // Participant ka data bharose layak nahi: har message ki permission yahin check hoti hai.
  function handleMessage(client, msg) {
    if (!clients.has(client) || !msg || typeof msg !== "object") return;
    if (msg.type === "join") handleJoin(client, msg);
    else if (msg.type === "request" && !client.token && client.name) client.requested = true;
    else if (msg.type === "leave") clients.delete(client);
    else if (msg.type === "media" && client.token) {
      client.ready = client.ready || msg.ready === true;
      client.mic = msg.mic === true;
      client.video = msg.video === true;
      client.screen = msg.screen === true;
      admit(client);
      updatePresenter(client);
    } else if (msg.type === "fit" && client.token) client.fit = cleanFit(msg.mode);
    else if (msg.type === "orient" && client.token) client.landscape = msg.landscape === true;
    else if (msg.type === "relay" && client.seq) return relay.want(client.id, client.seq, String(msg.source), msg.on === true);
    else if (msg.type === "chat" && client.seq) return relayChat(client, msg.text);
    else return;
    publish();
  }

  function handleConnection(conn) {
    if (clients.size >= 50) return conn.close(); // spam se bachao
    const client = { conn, id: conn.peer, token: null, name: "", ready: false, mic: false, video: false, seq: 0 };
    clients.add(client);
    // PeerJS says nothing when a connection never opens. Without this, failed attempts pile up
    // until the limit above refuses everyone.
    const giveUp = setTimeout(() => {
      clients.delete(client);
      conn.close();
    }, JOIN_TIMEOUT_MS * 2);
    conn.on("open", () => {
      clearTimeout(giveUp);
      closeWhenDead(conn);
    });
    conn.on("data", (msg) => handleMessage(client, msg));
    conn.on("close", () => clients.delete(client) && publish());
  }

  const signaling = createSignaling({
    id: selfId,
    onOpen() {
      online = true;
      handlers.onState({ problem: "" });
      publish();
    },
    onFail: (reason) => !online && handlers.onState({ problem: reason }),
    onUnsupported: () => handlers.onState({ phase: "closed", reason: "unsupported" }),
    onCall: (call) => (isScreenCall(call) ? screens : mesh).receive(call),
    onConnection: handleConnection,
  });
  publish();

  function addInvite(inviteName) {
    const invite = { token: createId(20), name: cleanName(inviteName), hostMuted: false };
    room.invites.push(invite);
    return invite;
  }
  const findRequest = (id) => [...clients].find((c) => c.id === id && c.requested);

  // ---- Interviewer ke actions ----
  return {
    start() {
      if (room.status !== "waiting" || !self.ready) return;
      room.status = "ongoing";
      room.startedAt = Date.now();
      [...clients].forEach(admit);
      publish();
    },
    /** Sabko disconnect karo. Peer chalu rehta hai taaki baad mein aane wale ko "ended" dikhe. */
    end() {
      if (room.status !== "ongoing") return;
      room.status = "ended";
      recording = "";
      presenterId = "";
      [...clients].forEach((c) => close(c, "ended"));
      relay.close();
      mesh.close();
      screens.close();
      publish();
    },
    invite(inviteName) {
      const invite = addInvite(inviteName);
      publish();
      return invite;
    },
    revoke(token) {
      room.invites = room.invites.filter((i) => i.token !== token);
      [...clients].filter((c) => c.token === token).forEach((c) => close(c, "removed"));
      publish();
    },
    approve(id) {
      const client = findRequest(id);
      if (!client) return;
      client.requested = false;
      send(client, { type: "approved", token: addInvite(client.name).token });
      publish();
    },
    reject(id) {
      const client = findRequest(id);
      if (!client) return;
      client.requested = false;
      send(client, { type: "rejected" });
      publish();
    },
    /** Invite par save hota hai, taaki participant refresh karke mute se na bach sake. */
    setHostMuted(id, on) {
      const invite = findInvite(joined().find((c) => c.id === id)?.token);
      if (!invite) return;
      invite.hostMuted = on;
      publish();
    },
    setMedia({ ready, mic, video, screen }) {
      Object.assign(self, { ready, mic, video, screen });
      updatePresenter(self);
      if (ready) [...clients].forEach(admit);
      publish();
    },
    setLandscape(landscape) {
      self.landscape = landscape;
      publish();
    },
    setFit(mode) {
      self.fit = mode;
      publish();
    },
    setRecording(kind) {
      recording = kind;
      publish();
    },
    setScreen: screens.setLocal,
    sendChat: (text) => relayChat(self, text),
    replaceTrack: mesh.replaceTrack,
    getDecodedFrames: mesh.decodedFrames,
    destroy() {
      relay.close();
      mesh.close();
      screens.close();
      signaling.destroy();
    },
  };
}
