import { deviceType } from "./device.js";

/** Member list + streams -> one tile per person, interviewer first. Before joining: only my preview. */
export function buildTiles({ meeting, isHost, name, media, fit }) {
  const localTile = (member) => ({
    id: "local",
    isLocal: true,
    isHost,
    name,
    deviceType: deviceType(),
    fit,
    stream: media.stream,
    audioTrack: media.audioTrack,
    micOn: media.micOn,
    videoOn: media.camOn,
    hostMuted: Boolean(member?.hostMuted),
    mirrored: true,
  });
  if (!meeting.members.length) return [localTile()];

  return meeting.members.map((member) => {
    if (member.id === meeting.selfId) return localTile(member);
    const stream = meeting.streams[member.id] || null;
    return {
      id: member.id,
      isLocal: false,
      isHost: member.isHost,
      name: member.name,
      deviceType: member.deviceType,
      fit: member.fit,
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
