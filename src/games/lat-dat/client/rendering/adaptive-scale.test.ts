import { describe, expect, it } from "vitest";
import { createAdaptiveScale } from "./adaptive-scale";

describe("createAdaptiveScale", () => {
  const feed = (drs: ReturnType<typeof createAdaptiveScale>, count: number, dt: number) => {
    let changed = false;
    for (let i = 0; i < count; i++) {
      if (drs.sample(dt)) changed = true;
    }
    return changed;
  };

  it("ignores single hitches and background tab gaps", () => {
    const drs = createAdaptiveScale("medium");
    expect(feed(drs, 40, 1 / 60)).toBe(false);
    expect(drs.sample(0.35)).toBe(false); // tab pause resets window
    expect(drs.sample(0)).toBe(false);
    expect(drs.scale).toBe(1);
  });

  it("steps down smoothly under sustained low FPS and respects quality floor", () => {
    const drs = createAdaptiveScale("medium");
    // 25 FPS (0.04s) for 0.8s+ triggers first smooth step down
    expect(feed(drs, 22, 0.04)).toBe(true);
    expect(drs.scale).toBeLessThan(1);
    expect(drs.scale).toBeGreaterThanOrEqual(0.72);

    // Sustained 20 FPS bottoms out cleanly at the medium floor (0.72)
    feed(drs, 200, 0.05);
    expect(drs.scale).toBe(0.72);
  });

  it("recovers gradually with backoff once frame times become smooth again", () => {
    const drs = createAdaptiveScale("medium");
    feed(drs, 22, 0.04); // 1 drop -> requiredCalm = 3 windows (~2.4s)
    const dropped = drs.scale;
    expect(dropped).toBeLessThan(1);

    // 1 smooth window (~0.8s @ 60fps) is not enough to jump back yet (no oscillation!)
    expect(feed(drs, 50, 1 / 60)).toBe(false);
    expect(drs.scale).toBe(dropped);

    // After sustained smooth windows, steps back up progressively to 1.0
    feed(drs, 200, 1 / 60);
    expect(drs.scale).toBeGreaterThan(dropped);
    feed(drs, 300, 1 / 60);
    expect(drs.scale).toBe(1);
  });

  it("resets cleanly when quality preset changes", () => {
    const drs = createAdaptiveScale("low");
    feed(drs, 120, 0.05);
    expect(drs.scale).toBe(0.62);
    drs.reset("high");
    expect(drs.scale).toBe(1);
  });
});
