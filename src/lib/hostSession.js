import { JOIN_TIMEOUT_MS, MAX_CHAT_LENGTH, MAX_PARTICIPANTS } from "../config.js";
import { roomLink } from "../features/invites/links.js";
import { createArRules } from "../features/ar/rules.js";
import { createLookRules } from "../features/looks/rules.js";
import { createBackgroundRules } from "../features/backgrounds/rules.js";
import { createFilterRules } from "../features/filters/rules.js";
import { createInviteRules } from "../features/invites/rules.js";
import { createLayoutRules } from "../features/layout/rules.js";
import { isEmojiMessage, isReaction } from "../features/reactions/reactions.js";
import { isSpecial, MIN_GAP_MS as SPECIAL_GAP_MS } from "../features/specials/specials.js";
import { createReactionRules } from "../features/reactions/rules.js";
import { isStrongComputer } from "./callQuality.js";
import { createMesh } from "./mesh.js";
import { loadRoom, saveRoom } from "./roomStore.js";
import { deviceType } from "./device.js";
import { createRelaySender } from "./relay.js";
import { createScreenLinks, isScreenCall } from "./screenLinks.js";
import { createSignaling } from "./signaling.js";
import { cleanFit } from "./tileLook.js";
import { closeWhenDead } from "./watchConnection.js";
import { cleanName, createId } from "./utils.js";

const cleanTrackId = (id) => (typeof id === "string" ? id.slice(0, 100) : "");

/**
 * The interviewer's session: the "server" of the meeting. Every permission is decided here.
 * Participants only send requests; status, member list, mute and chat go out from here.
 *
 * Participant -> host: join, request, media, filter, ar, look, background, chat, reaction, invite, relay, leave
 * Host -> participant: welcome, denied, rejected, approved, meeting, chat, reaction, special, invite-link, closed
 */
export function createHostSession({ roomId, name, getOutgoingStream, handlers }) {
  const selfId = `hr-${roomId}`;
  const room = loadRoom(roomId);
  const clients = new Set(); // { conn, id, token, device, deviceType, name, ready, mic, video, screen, seq, requested }
  let online = false;
  let recording = ""; // "16:9", "9:16", "both" or nothing

  // seq is based on the time, so it keeps growing after the host refreshes.
  let lastSeq = 0;
  const nextSeq = () => (lastSeq = Math.max(lastSeq + 1, Date.now()));
  const self = {
    id: selfId,
    key: "host",
    name,
    isHost: true,
    deviceType: deviceType(),
    fit: "blur",
    landscape: false, // phone held sideways
    ready: false,
    mic: false, // off until the interviewer turns them on
    video: false,
    screen: "", // id of the shared screen's video track; "" while not sharing
    hostMuted: false,
    hd: isStrongComputer(), // can show 1080p; see callQuality.js
    seq: nextSeq(),
  };

  // Passes people on to participants who cannot reach each other directly.
  const relay = createRelaySender({ getPeer: () => signaling.peer });
  const mesh = createMesh({ getPeer: () => signaling.peer, getOutgoingStream, onStreams: (streams) => {
    relay.sync({ streams });
    handlers.onStreams(streams);
  }, onTooMuch: () => {
    if (!self.hd) return;
    self.hd = false;
    publish();
  } });
  const screens = createScreenLinks({ getPeer: () => signaling.peer, onScreens: (screens) => {
    relay.sync({ screens });
    handlers.onScreens(screens);
  } });

  // ---- State ----

  const findInvite = (token) => room.invites.find((i) => i.token === token);
  const reactions = createReactionRules(room, findInvite);
  const invites = createInviteRules(room, findInvite);
  const filters = createFilterRules(room, findInvite);
  const ar = createArRules(room, findInvite, filters.mayUse);
  const looks = createLookRules(room, filters.mayUse);
  /** Taking the permission away also removes the filters at once, and they do not come back by themselves. */
  function allowFilters(client, on) {
    filters.allow(client, on);
    if (on) return;
    ar.choose(client, "");
    looks.clear(client);
  }
  const backgrounds = createBackgroundRules(room, findInvite);
  const layout = createLayoutRules(room);
  const joined = () => [...clients].filter((c) => c.seq).sort((a, b) => a.seq - b.seq);
  /** Names a person for the layout, also after they reconnect. The token itself must stay secret. */
  function keyOf(token) {
    const invite = findInvite(token);
    if (invite) invite.key ||= createId(10);
    return invite?.key || "";
  }
  const memberList = () => [
    { ...self, ar: ar.of(self), looks: looks.of(self) },
    ...joined().map((c) => ({ ...c, filter: filters.of(c), ar: ar.of(c), looks: looks.of(c), background: backgrounds.of(c), key: keyOf(c.token), isHost: false, hostMuted: Boolean(findInvite(c.token)?.hostMuted) })),
  ].map(({ id, key, name, isHost, deviceType: type, fit, landscape, mic, video, screen, hostMuted, hd, filter, ar: arFilter, looks: chosenLooks, background, seq }) => ({
    id, key, name, isHost, deviceType: type, fit: cleanFit(fit), landscape: landscape === true, mic, video, screen, hostMuted, hd: hd === true, filter: filter || "", ar: (!ar.isHeld(Boolean(recording)) && arFilter?.id) || "", looks: looks.isHeld(Boolean(recording)) ? [] : Object.values(chosenLooks).map((l) => l?.id || ""), background: (!backgrounds.isHeld(Boolean(recording)) && background) || "", seq,
  }));

  /** What someone needs to know about their own background. isHeld: off for everyone during this recording. */
  const backgroundFor = (person, canUse) => ({ canUse, chosen: backgrounds.of(person), isHeld: backgrounds.isHeld(Boolean(recording)) });

  function send(client, message) {
    if (client.conn.open) client.conn.send(message);
  }

  /** After every change: save, tell everyone, update connections and the UI. */
  function publish() {
    const members = memberList();
    saveRoom(roomId, room);
    const meeting = {
      type: "meeting",
      status: room.status,
      elapsed: room.startedAt ? Date.now() - room.startedAt : 0,
      recording,
    };
    for (const c of clients) {
      // People in the lobby do not get the member list, so they cannot connect to anyone.
      if (c.token) send(c, { ...meeting, reactions: { ...reactions.allowedFor(c), isFloatingOff: !room.reactions.floating }, canInvite: Boolean(c.seq) && invites.mayInvite(c), canFilter: Boolean(c.seq) && filters.mayUse(c), ar: ar.forPerson(c, Boolean(recording)), looks: looks.forPerson(c, Boolean(recording)), background: backgroundFor(c, Boolean(c.seq) && backgrounds.mayUse(c)), ...(c.seq && { layout: layout.forEveryone() }), members: c.seq ? members : [] });
    }
    if (room.status === "ongoing" && self.ready) {
      mesh.sync(members, selfId);
      screens.sync(members, selfId);
      relay.sync({ members });
    }
    handlers.onState({
      phase: online ? "joined" : "connecting",
      status: room.status,
      startedAt: room.startedAt,
      selfId,
      members,
      recording,
      reactions: { ...reactions.forHost(self, joined()), isFloatingOff: !room.reactions.floating },
      inviteAccess: { canInvite: true, link: roomLink(roomId), settings: invites.forHost(joined()) },
      filterAccess: { canUse: true, settings: { ...filters.forHost(joined()), ar: ar.forHost(joined()), looks: looks.forHost(joined()) } },
      arAccess: ar.forPerson(self, Boolean(recording)),
      lookAccess: looks.forPerson(self, Boolean(recording)),
      backgroundAccess: { ...backgroundFor(self, true), settings: backgrounds.forHost(joined()) },
      layout: layout.forHost(),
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
    setTimeout(() => client.conn.close(), 500); // time for the message to arrive
  }

  // ---- Access rules ----

  const isFull = () => joined().length + 1 >= MAX_PARTICIPANTS;

  /** The only way in: invited + meeting ongoing + a free seat. */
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

    // One invite = one person. If the same browser comes back, drop the old connection.
    const existing = [...clients].find((c) => c.token === invite.token);
    if (existing && existing.device !== client.device) return close(client, "in-use");
    if (existing) close(existing, "replaced");
    if (room.status === "ongoing" && isFull()) return close(client, "full");
    client.token = invite.token;
    client.requested = false;
    send(client, { type: "welcome" });
  }

  function relayChat(from, text) {
    if (isEmojiMessage(text) && !reactions.accepts(from, "chat")) return;
    const message = {
      type: "chat",
      name: from.name,
      text: String(text ?? "").slice(0, MAX_CHAT_LENGTH),
      time: new Date().toISOString(),
    };
    joined().forEach((c) => c !== from && send(c, message));
    if (from !== self) handlers.onChat(message);
  }

  /** An emoji over everyone's videos. The sender's own app already shows it. */
  function relayReaction(from, emoji) {
    if (recording || !isReaction(emoji) || !reactions.accepts(from, "floating")) return;
    const message = { type: "reaction", name: from.name, emoji };
    joined().forEach((c) => c !== from && send(c, message));
    handlers.onReaction(message);
  }

  /** Only the host's own app calls this. A "special" message from a participant is ignored. */
  let nextSpecialAt = 0;
  function sendSpecial(special) {
    if (room.status !== "ongoing" || !isSpecial(special) || Date.now() < nextSpecialAt) return;
    nextSpecialAt = Date.now() + SPECIAL_GAP_MS;
    const message = { type: "special", special, name: self.name };
    joined().forEach((c) => send(c, message));
    handlers.onSpecial(message);
  }

  /** Every step is checked here; without permission there is no link and no entry in the activity list. */
  function handleInvite(client, action) {
    if (room.status !== "ongoing" || !invites.mayInvite(client)) return send(client, { type: "invite-link", room: "" });
    if (action === "link") send(client, { type: "invite-link", room: roomId });
    else if (invites.record(client, action)) publish();
  }

  // Participant data cannot be trusted: every message is checked here.
  function handleMessage(client, msg) {
    if (!clients.has(client) || !msg || typeof msg !== "object") return;
    if (msg.type === "join") handleJoin(client, msg);
    else if (msg.type === "request" && !client.token && client.name) client.requested = true;
    else if (msg.type === "leave") clients.delete(client);
    else if (msg.type === "media" && client.token) {
      client.ready = client.ready || msg.ready === true;
      client.mic = msg.mic === true;
      client.video = msg.video === true;
      client.hd = msg.hd === true;
      client.screen = cleanTrackId(msg.screen);
      admit(client);
    } else if (msg.type === "fit" && client.token) client.fit = cleanFit(msg.mode);
    else if (msg.type === "orient" && client.token) client.landscape = msg.landscape === true;
    else if (msg.type === "filter" && client.seq) {
      if (!filters.choose(client, msg.id)) return;
    } else if (msg.type === "ar" && client.seq) {
      if (!ar.choose(client, msg.id, msg.level)) return;
    } else if (msg.type === "look" && client.seq) {
      if (!looks.choose(client, msg.pack, msg.id, msg.level)) return;
    } else if (msg.type === "background" && client.seq) {
      if (!backgrounds.choose(client, msg.id)) return;
    }
    else if (msg.type === "relay" && client.seq) return relay.want(client.id, client.seq, String(msg.source), msg.on === true);
    else if (msg.type === "chat" && client.seq) return relayChat(client, msg.text);
    else if (msg.type === "invite" && client.seq) return handleInvite(client, msg.action);
    else if (msg.type === "reaction" && client.seq) return relayReaction(client, msg.emoji);
    else return;
    publish();
  }

  function handleConnection(conn) {
    if (clients.size >= 50) return conn.close(); // protects against spam
    const client = { conn, id: conn.peer, token: null, name: "", ready: false, mic: false, video: false, screen: "", seq: 0 };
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

  // ---- Interviewer's actions ----
  return {
    start() {
      if (room.status !== "waiting" || !self.ready) return;
      room.status = "ongoing";
      room.startedAt = Date.now();
      [...clients].forEach(admit);
      publish();
    },
    /** Disconnect everyone. The peer keeps running, so latecomers see "ended". */
    end() {
      if (room.status !== "ongoing") return;
      room.status = "ended";
      recording = "";
      invites.forget();
      layout.forget();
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
    /** Saved on the invite, so a refresh does not get a participant out of the mute. */
    setHostMuted(id, on) {
      const invite = findInvite(joined().find((c) => c.id === id)?.token);
      if (!invite) return;
      invite.hostMuted = on;
      publish();
    },
    askInviteLink() {}, // the host's app always has it
    recordInvite(channel) {
      if (invites.record(self, channel)) publish();
    },
    setInviteMode(mode) {
      invites.setMode(mode);
      publish();
    },
    /** Saved on the invite, like setHostMuted. */
    setMayInvite(id, on) {
      const invite = findInvite(joined().find((c) => c.id === id)?.token);
      if (!invite) return;
      invite.mayInvite = on;
      publish();
    },
    setFilter(id) {
      if (filters.choose(self, id)) publish();
    },
    /** Saved on the invite, like setHostMuted. Taking it away also removes the filter at once. */
    setMayFilter(id, on) {
      const client = joined().find((c) => c.id === id);
      if (!client) return;
      allowFilters(client, on);
      publish();
    },
    setAllMayFilter(on) {
      joined().forEach((client) => allowFilters(client, on));
      publish();
    },
    setFiltersInRecording(on) {
      filters.setInRecording(on);
      publish();
    },
    setAr(id, level) {
      if (ar.choose(self, id, level)) publish();
    },
    /** The highest intensity someone can use. Saved on the invite. */
    setArMax(id, max) {
      const client = joined().find((c) => c.id === id);
      if (!client) return;
      ar.setMax(client, max);
      publish();
    },
    setArOff(isOff) {
      ar.setOff(isOff, [self, ...joined()]);
      publish();
    },
    setLook(pack, id, level) {
      if (looks.choose(self, pack, id, level)) publish();
    },
    setLooksOff(isOff) {
      looks.setOff(isOff);
      publish();
    },
    setTints(tints) {
      looks.setTints(tints);
      publish();
    },
    setBackground(id) {
      if (backgrounds.choose(self, id)) publish();
    },
    /** As with filters: taking it away also brings the normal camera back at once. */
    setMayChangeBackground(id, on) {
      const client = joined().find((c) => c.id === id);
      if (!client) return;
      backgrounds.allow(client, on);
      publish();
    },
    setAllMayChangeBackground(on) {
      joined().forEach((client) => backgrounds.allow(client, on));
      publish();
    },
    setBackgroundsInRecording(on) {
      backgrounds.setInRecording(on);
      publish();
    },
    /** sizes: { [key]: share }, or null for the normal layout. */
    setLayoutSizes(count, sizes) {
      layout.setSizes(count, sizes);
      publish();
    },
    setVideoFrame(count, frame) {
      layout.setFrame(count, frame);
      publish();
    },
    setTileHidden(key, isHidden, name) {
      layout.setHidden(key, isHidden, name);
      publish();
    },
    setLayoutOption(option, isOn) {
      layout.setOption(option, isOn);
      publish();
    },
    setReactionSettings(patch) {
      reactions.change(patch);
      publish();
    },
    /** Saved on the invite, like setHostMuted. */
    setReactionsBlocked(id, on) {
      const invite = findInvite(joined().find((c) => c.id === id)?.token);
      if (!invite) return;
      invite.reactionsBlocked = on;
      publish();
    },
    setMedia({ ready, mic, video, screen }) {
      Object.assign(self, { ready, mic, video, screen: cleanTrackId(screen) });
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
    sendReaction: (emoji) => relayReaction(self, emoji),
    sendSpecial,
    replaceTrack: mesh.replaceTrack,
    getDecodedFrames: mesh.decodedFrames,
    getLinks: mesh.links,
    destroy() {
      relay.close();
      mesh.close();
      screens.close();
      signaling.destroy();
    },
  };
}
