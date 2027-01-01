/**
 * For workers that change a video before it is sent (backgrounds, AR filters): takes camera pictures,
 * lets paint() change them, sends them on and watches the speed.
 * Handles the messages { output: WritableStream } and { input: ReadableStream or null, maxFps }.
 * Answers { painted } for the first picture, { slow: numbers } when this device cannot do it, { failed: text }.
 *
 * isReady(): false drops pictures. paint(frame, isSearch): returns the canvas to send; isSearch: look for
 * the person now, which is the slow part, or use the last result. maxEvery: search at least in every so many pictures.
 * minRate: pictures per second; less for 3 seconds is too slow.
 */
const SLOW_SECONDS = 3;

export const fail = (err) => self.postMessage({ failed: String(err?.message || err) });

export function createVideoLoop({ isReady, paint, maxEvery = 2, minRate = 15 }) {
  let writer = null;
  let reader = null;
  let run = 0;
  let hasPainted = false;
  let lastTime = 0;

  async function read({ input, maxFps }) {
    const mine = ++run;
    reader?.cancel().catch(() => {});
    reader = null;
    if (!input) return;
    const own = (reader = input.getReader());
    let lastSearch = -Infinity;
    let every = 1;
    let number = 0;
    let since = performance.now();
    let pictures = 0;
    let busy = 0;
    let slow = 0;
    for (;;) {
      const { value: frame, done } = await own.read();
      if (done) return;
      if (mine !== run) return frame.close();
      if (!writer || !isReady()) {
        frame.close();
        since = performance.now();
        continue;
      }
      const startedAt = performance.now();
      const isSearch = number++ % every === 0 && frame.timestamp - lastSearch > 1e6 / maxFps - 8000;
      if (isSearch) lastSearch = frame.timestamp;
      try {
        const canvas = paint(frame, isSearch);
        lastTime = Math.max(lastTime + 1000, frame.timestamp); // another camera may have another clock
        await writer.write(new VideoFrame(canvas, { timestamp: lastTime }));
      } finally {
        frame.close();
      }
      if (!hasPainted) {
        hasPainted = true;
        self.postMessage({ painted: true });
      }
      const now = performance.now();
      busy += now - startedAt;
      pictures += 1;
      const ms = now - since;
      if (ms < 1000) continue;
      // A slow camera alone is no reason to stop: this thread must also have been busy.
      const isBusy = busy / ms > 0.6;
      slow = (pictures * 1000) / ms < minRate && isBusy ? slow + 1 : 0;
      // Too much for every picture: search in every second one, or less often. Back when that is easy.
      const cost = busy / pictures;
      if (cost > 28) every = Math.min(every + 1, maxEvery);
      else if (cost < 13) every = Math.max(every - 1, 1);
      if (slow >= SLOW_SECONDS) return self.postMessage({ slow: `${Math.round((pictures * 1000) / ms)} pictures per second, ${Math.round(cost)} ms each` });
      since = now;
      pictures = busy = 0;
    }
  }

  return function onMessage(data) {
    if (data.output) writer = data.output.getWriter();
    else if ("input" in data) read(data).catch(fail);
  };
}
