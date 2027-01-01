import { useEffect, useState } from "react";
import { MEDIA_CONSTRAINTS } from "../../config.js";
import { isHandheld } from "../../lib/device.js";

async function listCameras() {
  const devices = (await navigator.mediaDevices?.enumerateDevices?.().catch(() => [])) || [];
  return devices.filter((d) => d.kind === "videoinput");
}

/** More than one camera? Browsers tell only after the camera was allowed, so it is checked again then. */
export function useHasCameras(camera) {
  const [hasMore, setHasMore] = useState(false);
  useEffect(() => {
    let isGone = false;
    const check = async () => {
      const cameras = await listCameras();
      if (!isGone) setHasMore(cameras.length > 1);
    };
    check();
    navigator.mediaDevices?.addEventListener?.("devicechange", check);
    return () => {
      isGone = true;
      navigator.mediaDevices?.removeEventListener?.("devicechange", check);
    };
  }, [camera]);
  return hasMore;
}

/** "environment" for a back camera, otherwise "user". */
export function facingOf(track) {
  const { facingMode } = track?.getSettings?.() || {};
  if (facingMode) return facingMode === "environment" ? "environment" : "user";
  return /back|rear|environment/i.test(track?.label || "") ? "environment" : "user";
}

async function open(camera) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { ...MEDIA_CONSTRAINTS.video, ...camera } });
  return stream.getVideoTracks()[0];
}

/**
 * Opens the other camera: { track, err }. err: it did not work, and track is the old camera (or
 * null when that could not be opened again either).
 */
export async function openOtherCamera(current) {
  const { deviceId } = current.getSettings();
  const cameras = await listCameras();
  const place = cameras.findIndex((c) => c.deviceId === deviceId);
  const next = cameras[(place + 1) % cameras.length];
  if (!isHandheld()) {
    try {
      if (!next || next.deviceId === deviceId) throw new Error("There is no other camera.");
      const track = await open({ deviceId: { exact: next.deviceId } });
      current.stop();
      return { track };
    } catch (err) {
      return { track: current, err };
    }
  }
  // Most phones can use only one camera at a time, so the old one has to stop first.
  const facing = facingOf(current) === "environment" ? "user" : "environment";
  current.stop();
  try {
    return { track: await open({ facingMode: { exact: facing } }).catch((err) => {
      if (err.name !== "OverconstrainedError" || !next || next.deviceId === deviceId) throw err;
      return open({ deviceId: { exact: next.deviceId } });
    }) };
  } catch (err) {
    return { track: await open(deviceId ? { deviceId: { exact: deviceId } } : {}).catch(() => null), err };
  }
}
