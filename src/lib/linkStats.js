/** Numbers of one call for the debug panel. label: how it runs; "" while it is not connected. */
export async function describeLink(call, label) {
  const pc = call?.peerConnection;
  const stats = pc ? [...(await pc.getStats().catch(() => new Map())).values()] : [];
  const inbound = (kind) => stats.find((s) => s.type === "inbound-rtp" && s.kind === kind);
  const pair = stats.find((s) => s.type === "candidate-pair" && s.nominated && s.state === "succeeded");
  const isTurn = [pair?.localCandidateId, pair?.remoteCandidateId].some((id) => stats.find((s) => s.id === id)?.candidateType === "relay");
  return {
    path: label ? `${label}${isTurn ? " (TURN)" : ""}` : "",
    frames: inbound("video")?.framesDecoded || 0,
    audioBytes: inbound("audio")?.bytesReceived || 0,
  };
}
