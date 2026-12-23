import { expect, it } from "vitest";
import { atmosphereTargets } from "./dusk";

it("stays bright during early day and smoothly deepens dusk in the last 30s", () => {
  const base = {
    hide: 0,
    night: false,
    change: null,
    dayDuration: 90,
    map: "oak" as const,
  };
  expect(atmosphereTargets({ ...base, hide: 8, time: 90 })).toEqual({
    dusk: 0,
    blood: 0,
    night: 0,
  });
  expect(atmosphereTargets({ ...base, time: 60 }).dusk).toBe(0);
  const mid = atmosphereTargets({ ...base, time: 15 });
  expect(mid.dusk).toBeCloseTo(0.5);
  expect(mid.blood).toBe(0);
  expect(mid.night).toBe(0);
  const end = atmosphereTargets({ ...base, time: 0 });
  expect(end.dusk).toBe(1);
});

it("peaks blood moon tint during warning and settles into night", () => {
  const warning = atmosphereTargets({
    hide: 0,
    night: true,
    change: { tick: 1, age: 0.5, spot: null, phase: "warning" },
    time: 25,
    dayDuration: 90,
    map: "mangrove",
  });
  expect(warning.blood).toBe(1);
  expect(warning.dusk).toBe(1);

  const night = atmosphereTargets({
    hide: 0,
    night: true,
    change: null,
    time: 20,
    dayDuration: 90,
    map: "mangrove",
  });
  expect(night).toEqual({ dusk: 0, blood: 0, night: 1 });
});

it("keeps glow map twilight subtle", () => {
  const glow = atmosphereTargets({
    hide: 0,
    night: false,
    change: null,
    time: 0,
    dayDuration: 90,
    map: "glow",
  });
  expect(glow.dusk).toBeLessThan(0.5);
});
