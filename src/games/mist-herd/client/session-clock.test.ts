import { afterEach, expect, it, vi } from "vitest";
import { sessionClock } from "./session-clock";
import { idleLoungeInput, spawnLoungeActor, stepLoungeActor } from "../logic/lounge";

afterEach(() => vi.unstubAllGlobals());

function browserClock() {
  const page = { hidden: false };
  let paint: FrameRequestCallback = () => {};
  const worker = { onmessage: () => {}, terminate: vi.fn() };
  vi.stubGlobal("document", page);
  vi.stubGlobal("Worker", class { constructor() { return worker; } });
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => { paint = fn; return 1; });
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  return { page, worker, paint: (now: number) => paint(now) };
}

it("keeps ticking when a covered window stops painting but still reports visible", () => {
  let now = 0;
  vi.stubGlobal("performance", { now: () => now });
  const browser = browserClock();
  const tick = vi.fn();
  const stop = sessionClock(tick);
  browser.paint(0);
  now = 60;
  browser.worker.onmessage();
  now = 76;
  browser.worker.onmessage();
  expect(tick.mock.calls).toEqual([[0, true], [60, false], [76, false]]);
  browser.paint(80);
  now = 90;
  browser.worker.onmessage();
  expect(tick).toHaveBeenCalledTimes(4);
  stop();
});

it("keeps a guest moving with no host paint frames, then resumes rendering without duplicate ticks", () => {
  let now = 16;
  vi.stubGlobal("performance", { now: () => now });
  const browser = browserClock();
  const guest = spawnLoungeActor("guest", 0);
  const initialZ = guest.z;
  const renders = vi.fn();
  let ticks = 0;
  const stop = sessionClock((now, paint) => {
    ticks++;
    stepLoungeActor(guest, { ...idleLoungeInput, forward: 1 }, 1 / 60);
    if (paint) renders(now);
  });
  browser.paint(16);
  browser.worker.onmessage();
  expect(ticks).toBe(1);
  browser.page.hidden = true;
  for (let i = 0; i < 60; i++) { now += 1000 / 60; browser.worker.onmessage(); }
  expect(ticks).toBe(61);
  expect(Math.abs(guest.z - initialZ)).toBeGreaterThan(2);
  expect(renders).toHaveBeenCalledTimes(1);
  browser.paint(1016);
  expect(ticks).toBe(61);
  browser.page.hidden = false;
  browser.paint(1032);
  now = 1032;
  browser.worker.onmessage();
  expect(ticks).toBe(62);
  expect(renders).toHaveBeenCalledTimes(2);
  stop();
  browser.page.hidden = true;
  browser.worker.onmessage();
  browser.paint(1048);
  expect(ticks).toBe(62);
  expect(browser.worker.terminate).toHaveBeenCalledOnce();
});
