import { STUN_SERVERS, TURN, TURN_FETCH_MS } from "../config.js";
import { logJoin } from "./joinLog.js";

let loading = null;

async function fetchServers() {
  const response = await fetch(TURN.credentialsUrl, { signal: AbortSignal.timeout?.(TURN_FETCH_MS), credentials: "omit" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body = await response.json();
  const servers = Array.isArray(body) ? body : [body.iceServers].flat().filter(Boolean);
  if (!servers.length) throw new Error("the answer has no servers");
  return servers;
}

async function load() {
  const fixed = TURN.urls.length ? [{ urls: TURN.urls, username: TURN.username, credential: TURN.credential }] : [];
  if (!TURN.credentialsUrl) {
    logJoin("turn", fixed.length ? "using the TURN server from the build" : "NOT SET: strict networks cannot connect (see README, TURN server)");
    return [...STUN_SERVERS, ...fixed];
  }
  try {
    const servers = await fetchServers();
    logJoin("turn", "credentials received");
    return [...STUN_SERVERS, ...servers, ...fixed];
  } catch (err) {
    loading = null; // ask again on the next attempt
    logJoin("turn", `credentials FAILED: ${err.message}`);
    return [...STUN_SERVERS, ...fixed];
  }
}

/** STUN plus the configured TURN relay. Never fails: without TURN, most networks still connect. */
export const loadIceServers = () => (loading ??= load());
