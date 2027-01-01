import { deviceType } from "./device.js";
import { STR } from "../strings.js";

/** Member list + streams -> one tile per person, interviewer first. Before joining: only my preview. */
export function buildTiles({ meeting, isHost, name, media, fit, landscape, isMirrored = true }) {
  const localTile = (member, color = 0) => ({
    id: "local",
    key: member?.key || "", // stays the same when someone reconnects
    color,
    isLocal: true,
    isHost,
    name,
    deviceType: deviceType(),
    fit,
    landscape,
    stream: media.stream,
    audioTrack: media.audioTrack,
    micOn: media.micOn,
    videoOn: media.camOn,
    hostMuted: Boolean(member?.hostMuted),
    isSharing: Boolean(member?.screen),
    filter: member?.filter || "", // see features/filters/list.js
    ar: member?.ar || "", // already in the video; see features/ar
    looks: member?.looks || [], // the same: [enhance, natural]; see features/looks
    background: member?.background || "", // already in the video; see features/backgrounds
    mirrored: isMirrored,
  });
  if (!meeting.members.length) return [localTile()];

  return meeting.members.map((member, color) => {
    if (member.id === meeting.selfId) return localTile(member, color);
    const stream = meeting.streams[member.id] || null;
    return {
      id: member.id,
      key: member.key || "",
      color, // place in lib/tileThemes.js, a different one for each person
      isLocal: false,
      isHost: member.isHost,
      name: member.name,
      deviceType: member.deviceType,
      fit: member.fit,
      landscape: member.landscape,
      stream,
      audioTrack: stream?.getAudioTracks()[0],
      micOn: member.mic && !member.hostMuted,
      videoOn: member.video,
      hostMuted: member.hostMuted,
      isSharing: Boolean(member.screen),
      filter: member.filter || "",
      ar: member.ar || "",
      looks: member.looks || [],
      background: member.background || "",
      mirrored: false,
    };
  });
}

/** One tile per shared screen, keyed by person and track. isLocal means I am the one sharing. */
export function buildScreenTiles({ meeting, localScreen }) {
  return meeting.members.flatMap((presenter, color) => {
    if (!presenter.screen) return [];
    const isLocal = presenter.id === meeting.selfId;
    if (isLocal && !localScreen) return []; // stopped here; the interviewer's update is on its way
    const stream = (isLocal ? localScreen : meeting.screens[presenter.id]) || null;
    return {
      id: `screen:${presenter.id}:${presenter.screen}`,
      key: presenter.key ? `screen:${presenter.key}` : "",
      color, // the same as the presenter's own tile
      isScreen: true,
      isLocal,
      name: presenter.name,
      stream,
      audioTrack: stream?.getAudioTracks()[0],
      hostMuted: presenter.hostMuted,
    };
  });
}

/** People in the strip beside shared screens: whoever shares comes first, right by their screen. */
export const sharersFirst = (tiles) => [...tiles.filter((t) => t.isSharing), ...tiles.filter((t) => !t.isSharing)];

/**
 * Gray tiles for the preview while the interviewer is still alone: the invited people, or one
 * "Waiting..." tile. Once someone joins, the preview shows exactly who is being recorded.
 */
export function buildPlaceholders({ members, invites }) {
  if (members.length > 1) return [];
  const names = invites.length ? invites.slice(0, 5).map((invite) => invite.name) : [STR.buildTiles.waiting];
  return names.map((name, i) => ({ id: `waiting-${i}`, color: i + 1, name, stream: null, micOn: true, isWaiting: true }));
}
