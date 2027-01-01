import { CALL_QUALITY } from "../config.js";
import { isHandheld } from "./device.js";
import { logJoin } from "./joinLog.js";
import { relieve } from "./relief.js";
import { cameraOf } from "./trackSource.js";

const { levels, hdOthers, halfFrom } = CALL_QUALITY;
const CHECK_MS = 3000;
const SETTLE_CHECKS = 3; // after a change or a new connection, the numbers mean nothing for a moment
const MAX_CAMERA_TRIES = 5;
const MAX_WASTED = 7; // about 20 seconds: a new connection needs time to reach its full speed
const BAD_CHECKS = 2; // in a row, before going down
const GOOD_CHECKS = 10; // before trying one level up
const MAX_GOOD_CHECKS = 80;

/** A computer that can send and show 1080p next to a recording. Phones stay at 720p: heat and battery. */
export const isStrongComputer = () => !isHandheld() && (navigator.hardwareConcurrency || 0) >= 8 && (navigator.deviceMemory ?? 8) >= 8;

/** The best level allowed now: an index in CALL_QUALITY.levels. canHd: everyone here can use 1080p. */
export const bestLevel = (others, canHd) => (others >= halfFrom ? levels.length - 1 : others <= hdOthers && canHd ? 0 : 1);

/**
 * Decides the level from one check after another. Down quickly, up slowly, and slower after each
 * time that going up did not work. A weak connection is left to the browser, which already sends less then.
 */
export function createLevelRules(makeRoom = () => false) {
  let level = null;
  let lastBest = null;
  let settle = 0;
  let bad = 0;
  let good = 0;
  let wanted = GOOD_CHECKS;
  let wentUp = false;
  function change(next) {
    level = next;
    settle = SETTLE_CHECKS;
    bad = good = 0;
    return level;
  }
  return {
    settle: () => (settle = SETTLE_CHECKS),
    /** best: see bestLevel. check: { isBusy, isWeak: only the connection } or null when nothing is being sent. Returns the level to use. */
    next(best, check) {
      // People left: back to the best at once, unless this computer was too busy for the old one.
      const isFree = lastBest !== null && best < lastBest && level === lastBest;
      lastBest = best;
      if (level === null || level < best || isFree) return change(best);
      if (!check) return level;
      if (settle > 0) return settle--, level;
      if (check.isBusy) {
        good = 0;
        if (++bad < BAD_CHECKS) return level;
        if (!check.isWeak && makeRoom()) return change(level); // something less important was turned off
        if (level === levels.length - 1) return level;
        if (wentUp) wanted = Math.min(wanted * 2, MAX_GOOD_CHECKS);
        wentUp = false;
        return change(level + 1);
      }
      bad = 0;
      if (level === best || ++good < wanted) return level;
      wentUp = true;
      return change(level - 1);
    },
  };
}

/** The short side of a picture, so upright phone video counts the same. */
const shortSide = ({ width = 0, height = 0 }) => Math.min(width, height);

/** The camera can give 1080p but does not. Chrome says "ok" without a change while another tab uses the camera in 720p. */
function isBelowHd(track) {
  const { width, height } = track?.getCapabilities?.() || {};
  return shortSide({ width: width?.max, height: height?.max }) >= 1080 && shortSide(track.getSettings()) < 1080;
}

/** Sets the size of the camera itself. 1080p only when it also gives enough frames; otherwise it stays as it is. */
async function setCameraSize(track, isHd) {
  if (track?.readyState !== "live" || !track.getCapabilities) return;
  const now = shortSide(track.getSettings());
  if (isHd ? !isBelowHd(track) : now < 1080) return;
  const size = isHd ? { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30, min: 24 } } : { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } };
  await track.applyConstraints(size).catch((err) => logJoin("quality", `camera stays at ${now}p (${err.name})`));
}

/** Busy: my computer cannot encode in time. Compared with the last check of the same connection. */
function readSending(stats, old) {
  const list = [...stats.values()];
  const sent = list.find((s) => s.type === "outbound-rtp" && s.kind === "video");
  const source = list.find((s) => s.type === "media-source" && s.kind === "video");
  const got = list.find((s) => s.type === "inbound-rtp" && s.kind === "video");
  const now = { at: sent?.timestamp ?? got?.timestamp, sent: sent?.framesEncoded, source: source?.frames, received: got?.framesReceived, dropped: got?.framesDropped };
  const seconds = old ? (now.at - old.at) / 1000 : 0;
  const rate = (key) => (seconds > 0 && now[key] >= old[key] ? (now[key] - old[key]) / seconds : null);
  const fps = rate("sent");
  const sourceFps = rate("source");
  const receivedFps = rate("received");
  return {
    now,
    isSending: fps !== null,
    // The browser says so, or the camera gives many frames and far fewer are sent, whatever the reason.
    isBusy: sent?.qualityLimitationReason === "cpu" || (fps !== null && sourceFps >= 20 && fps < sourceFps * 0.7),
    // The connection is too weak for a large picture, so a large camera picture is only work for nothing.
    isSmall: shortSide({ width: sent?.frameWidth, height: sent?.frameHeight }) < 720,
    // The camera itself is too slow at this size.
    isCameraSlow: sourceFps !== null && sourceFps > 0 && sourceFps < 18,
    // I cannot show what I get.
    isLate: receivedFps >= 10 && rate("dropped") > receivedFps * 0.2,
  };
}

/**
 * The quality of my camera for everyone, adjusted every few seconds.
 * getLinks: connected peer connections. onTooMuch: this computer cannot show 1080p; the others should send less.
 */
export function createCallQuality({ getLinks, onTooMuch }) {
  const rules = createLevelRules(relieve);
  const seen = new WeakMap(); // peer connection -> numbers of the last check
  let camera = null;
  let others = 0;
  let canHd = false;
  let isHdOff = false; // this camera is too slow in 1080p
  let slowCamera = 0;
  let late = 0;
  let level = null;
  let run = 0; // only the newest change counts
  let changing = Promise.resolve();
  let cameraTries = 0;
  let wasted = 0; // checks in which the connection was too weak for 1080p
  let isChecking = false;

  const best = () => bestLevel(others, canHd && !isHdOff && isStrongComputer());

  async function tune(pc) {
    const sender = pc.getSenders().find((s) => s.track?.kind === "video");
    const params = sender?.getParameters();
    if (!params?.encodings?.length || level === null) return;
    const { short, bitrate } = levels[level];
    const size = shortSide(cameraOf(sender.track).getSettings());
    const isBlank = size > 0 && size <= 180; // the black picture while the camera is off
    Object.assign(params.encodings[0], {
      maxBitrate: others >= halfFrom ? CALL_QUALITY.halfBitrates[Math.min(others - halfFrom, CALL_QUALITY.halfBitrates.length - 1)] : bitrate,
      maxFramerate: 30,
      scaleResolutionDownBy: isBlank || !size ? 1 : Math.max(1, size / short),
    });
    params.degradationPreference = "maintain-framerate"; // smooth faces; shared screens keep their size instead
    await sender.setParameters(params).catch((err) => console.warn("Could not set the video quality:", err));
  }

  /** One change after the other: two at the same time could leave the camera at the older size. */
  function apply() {
    const mine = ++run;
    changing = changing.then(async () => {
      if (mine !== run) return;
      await setCameraSize(camera, level === 0);
      await Promise.all(getLinks().map(tune));
    });
  }

  function use(next) {
    if (next === level) return;
    if (level !== null) logJoin("quality", `my video: ${levels[next].short}p`);
    level = next;
    cameraTries = 0;
    apply();
  }

  async function check() {
    if (isChecking || !others) return;
    isChecking = true;
    try {
      const results = await Promise.all(getLinks().map(async (pc) => {
        const result = readSending(await pc.getStats(), seen.get(pc));
        seen.set(pc, result.now);
        return result;
      }));
      const isOn = camera?.readyState === "live" && camera.enabled && !document.hidden;
      const sending = isOn ? results.filter((r) => r.isSending) : [];
      late = !document.hidden && results.some((r) => r.isLate) ? late + 1 : 0;
      if (late === BAD_CHECKS) onTooMuch();
      // Twice in a row: one check may include seconds in which the camera was off.
      slowCamera = level === 0 && sending.length && sending.every((r) => r.isCameraSlow) ? slowCamera + 1 : 0;
      if (slowCamera >= BAD_CHECKS && !relieve()) isHdOff = true;
      if (level === 0 && isOn && cameraTries < MAX_CAMERA_TRIES && isBelowHd(camera)) {
        cameraTries += 1;
        apply();
      }
      wasted = level === 0 && sending.length && sending.every((r) => r.isSmall) ? wasted + 1 : 0;
      const isBusy = sending.some((r) => r.isBusy);
      use(rules.next(best(), sending.length ? { isBusy: isBusy || wasted >= MAX_WASTED, isWeak: !isBusy } : null));
    } catch {
      // A connection closed meanwhile; the next check has the right ones.
    } finally {
      isChecking = false;
    }
  }
  let timer = 0;

  return {
    /** count: other people. everyoneCanHd: all of them can show 1080p. */
    setPeople(count, everyoneCanHd) {
      const isNewCount = count !== others;
      others = count;
      canHd = everyoneCanHd;
      if (!count) {
        clearInterval(timer);
        timer = 0;
        return;
      }
      timer ||= setInterval(check, CHECK_MS);
      const next = rules.next(best(), null);
      if (next !== level) use(next);
      else if (isNewCount) apply(); // same size, but the bitrate also depends on the number of people
    },
    setCamera(track) {
      if (cameraOf(track) === camera) return;
      camera = cameraOf(track);
      isHdOff = false;
      rules.settle();
      if (level !== null) apply();
    },
    /** A connection is ready: give it the present quality. */
    addLink(pc) {
      rules.settle();
      tune(pc);
    },
  };
}
