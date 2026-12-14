import { it, expect, vi } from "vitest";
import { voices } from "./voices";
it("protects nearby sources and caps total and per-group voices", () => {
  const v = voices(),
    stop = vi.fn();
  for (const group of [
    "step",
    "action",
    "ambient",
    "creature",
    "ui",
  ] as const) {
    for (let i = 0; i < 10; i++) v.add({ group, priority: 1, stop });
    expect(v.active.size).toBeLessThanOrEqual(28);
  }
  expect(v.active.size).toBe(28);
  expect(v.add({ group: "step", priority: 0.1, stop })).toBe(false);
  expect(v.add({ group: "ui", priority: 2, stop })).toBe(true);
  v.clear();
  expect(v.active.size).toBe(0);
  expect(stop).toHaveBeenCalledTimes(51);
});
