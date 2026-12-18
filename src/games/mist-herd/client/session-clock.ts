/** Paint only in the foreground; continue simulation/network work in the background. */
export function sessionClock(tick: (now: number, paint: boolean) => void) {
  let stopped = false;
  let frame = 0;
  let lastPaint = performance.now();
  let worker: Worker | undefined;
  let fallback: ReturnType<typeof setInterval> | undefined;
  const background = () => {
    const now = performance.now();
    // Some browsers stop painting an occluded window before reporting hidden.
    if (!stopped && (document.hidden || now - lastPaint > 50)) tick(now, false);
  };
  const startFallback = () => {
    worker?.terminate();
    worker = undefined;
    if (!stopped && fallback === undefined)
      fallback = setInterval(background, 1000 / 60);
  };
  try {
    worker = new Worker(new URL("./session-clock.worker.ts", import.meta.url));
    worker.onmessage = background;
    worker.onerror = startFallback;
  } catch {
    startFallback();
  }
  const paint = (now: number) => {
    if (stopped) return;
    if (!document.hidden) {
      lastPaint = now;
      tick(now, true);
    }
    frame = requestAnimationFrame(paint);
  };
  frame = requestAnimationFrame(paint);
  return () => {
    stopped = true;
    cancelAnimationFrame(frame);
    worker?.terminate();
    if (fallback !== undefined) clearInterval(fallback);
  };
}
