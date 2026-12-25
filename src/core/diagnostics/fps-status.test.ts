import { describe, expect, it } from "vitest";
import { frameCounter, pingQuality } from "./fps-status";

/** Feeds frames at a steady pace and collects the figures that come out. */
const run = (tick: (now: number) => number | null, from: number, step: number, count: number) =>
  Array.from({ length: count }, (_, i) => tick(from + i * step)).filter((fps) => fps !== null);

describe("frameCounter", () => {
  it("gives the rate once a second", () => {
    expect(run(frameCounter(), 0, 20, 101)).toEqual([50, 50]);
  });

  it("starts over after a pause instead of reporting a slow second", () => {
    const tick = frameCounter();
    run(tick, 0, 20, 30);
    expect(run(tick, 60_000, 20, 51)).toEqual([50]);
  });
});

describe("pingQuality", () => {
  it("rates low, middling and high round trips", () => {
    expect([40, 99, 100, 199, 200].map(pingQuality)).toEqual(["good", "good", "fair", "fair", "poor"]);
  });
});
