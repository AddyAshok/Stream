const entries = [];
const startedAt = Date.now();

/**
 * Notes where joining got to or failed: permission | turn | signaling | room | ice | reply | media.
 * Shown in the browser console and copied by "Copy details for support". Never put tokens in here.
 */
export function logJoin(stage, detail) {
  const line = `+${((Date.now() - startedAt) / 1000).toFixed(1)}s [${stage}] ${detail}`;
  entries.push(line);
  if (entries.length > 150) entries.shift();
  console.info(`join ${line}`);
}

export const recentLog = (count) => entries.slice(-count);

export const joinDetails = () =>
  [new Date().toISOString(), navigator.userAgent, `online: ${navigator.onLine}, https: ${window.isSecureContext}`, ...entries].join("\n");

/** Ways to connect that a side found: host = same network, srflx = internet, relay = TURN. */
export function candidateTypes(description) {
  const types = new Set([...(description?.sdp || "").matchAll(/ typ (\w+)/g)].map((m) => m[1]));
  return [...types].join("+") || "none";
}
