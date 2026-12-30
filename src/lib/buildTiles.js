import { deviceType } from "./device.js";

/** Member list + streams -> one tile per person, interviewer first. Before joining: only my preview. */
export function buildTiles({ meeting, isHost, name, media, fit, landscape }) {
  const localTile = (member, color = 0) => ({
    id: "local",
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
    mirrored: true,
  });
  if (!meeting.members.length) return [localTile()];

  return meeting.members.map((member, color) => {
    if (member.id === meeting.selfId) return localTile(member, color);
    const stream = meeting.streams[member.id] || null;
    return {
      id: member.id,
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
      mirrored: false,
    };
  });
}

/** Tile for the shared screen, or null. isLocal means I am the one sharing. */
export function buildScreenTile({ meeting, localScreen }) {
  const presenter = meeting.members.find((m) => m.id === meeting.presenterId);
  if (!presenter) return null;
  const isLocal = presenter.id === meeting.selfId;
  const stream = isLocal ? localScreen : meeting.remoteScreen;
  return {
    id: "screen",
    isScreen: true,
    isLocal,
    name: presenter.name,
    stream,
    audioTrack: stream?.getAudioTracks()[0],
    hostMuted: presenter.hostMuted,
  };
}

/**
 * Gray tiles for the preview while the interviewer is still alone: the invited people, or one
 * "Waiting..." tile. Once someone joins, the preview shows exactly who is being recorded.
 */
export function buildPlaceholders({ members, invites }) {
  if (members.length > 1) return [];
  const names = invites.length ? invites.slice(0, 5).map((invite) => invite.name) : ["Waiting..."];
  return names.map((name, i) => ({ id: `waiting-${i}`, color: i + 1, name, stream: null, micOn: true, isWaiting: true }));
}
