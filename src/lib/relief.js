/**
 * When this device is too busy, extras stop one by one, before filters or video quality.
 * Each registers itself here while it runs. Lower order goes first: background 1, AR filter 2, looks 3.
 */
const REST_MS = 8000; // time to see if that was enough, before the next one stops
const stops = new Map(); // order -> function
let lastStop = -Infinity;
export function setRelief(order, stop) {
  if (stop) stops.set(order, stop);
  else stops.delete(order);
}
/** true: something was turned off now or a moment ago, so give the device time. */
export function relieve() {
  if (performance.now() - lastStop < REST_MS) return true;
  if (!stops.size) return false;
  const order = Math.min(...stops.keys());
  const stop = stops.get(order);
  stops.delete(order);
  lastStop = performance.now();
  stop();
  return true;
}
