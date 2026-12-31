import { useEffect, useRef } from "react";
import { logJoin } from "../lib/joinLog.js";

/** Notes who came, left, or switched mic or camera, for the debug panel and support details. */
export function useMemberLog({ members, streams, selfId }) {
  const known = useRef(new Map()); // id -> { name, mic, camera, media }
  useEffect(() => {
    const next = new Map();
    for (const m of members) {
      if (m.id === selfId) continue;
      next.set(m.id, { name: m.name, mic: m.mic && !m.hostMuted ? "on" : "off", camera: m.video ? "on" : "off", media: streams[m.id] ? "received" : "not received" });
    }
    for (const [id, now] of next) {
      const old = known.current.get(id);
      if (!old) logJoin("people", `${now.name} connected`);
      for (const key of ["mic", "camera", "media"]) {
        if (old ? old[key] !== now[key] : key !== "media") logJoin("people", `${now.name}: ${key} ${now[key]}`);
      }
    }
    for (const [id, { name }] of known.current) if (!next.has(id)) logJoin("people", `${name} disconnected`);
    known.current = next;
  }, [members, streams, selfId]);
}
