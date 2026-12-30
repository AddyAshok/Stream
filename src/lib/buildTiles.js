/**
 * Member list + streams -> screen aur recording ke tiles (interviewer hamesha pehle).
 * Meeting mein aane se pehle sirf apna preview dikhta hai.
 */
export function buildTiles({ meeting, isHost, name, media, screenStream, videoOn }) {
  const localTile = (member) => ({
    id: "local",
    isLocal: true,
    isHost,
    name,
    stream: screenStream || media.stream,
    audioTrack: media.stream?.getAudioTracks()[0],
    micOn: media.micOn,
    videoOn,
    hostMuted: Boolean(member?.hostMuted),
    mirrored: !screenStream,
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
      stream,
      audioTrack: stream?.getAudioTracks()[0],
      micOn: member.mic && !member.hostMuted,
      videoOn: member.video,
      hostMuted: member.hostMuted,
      mirrored: false,
    };
  });
}
