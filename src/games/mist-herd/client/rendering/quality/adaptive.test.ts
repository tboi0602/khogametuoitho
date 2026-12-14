import { it, expect } from "vitest";
import { adaptive } from "./adaptive";
import { tiers } from "./tiers";
it("ignores pauses, isolated stalls and normal cadence jitter", () => {
  const q = adaptive("medium", "auto");
  for (let i = 0; i < 600; i++)
    q.step(i % 100 === 0 ? 0.8 : i % 2 ? 0.019 : 0.015);
  expect(q.state).toEqual({ tier: "medium", scale: 1 });
});
it("lowers resolution before detail, then recovers conservatively", () => {
  const q = adaptive("high", "auto");
  for (let i = 0; i < 60; i++) q.step(0.04);
  expect(q.state.tier).toBe("high");
  expect(q.state.scale).toBeLessThan(1);
  for (let i = 0; i < 600; i++) q.step(0.05);
  expect(q.state).toEqual({ tier: "low", scale: tiers.low.min });
  for (let i = 0; i < 180; i++) q.step(1 / 60);
  expect(q.state.scale).toBe(tiers.low.min);
  for (let i = 0; i < 400; i++) q.step(1 / 60);
  expect(q.state.scale).toBeGreaterThan(tiers.low.min);
  expect(q.state.scale).toBeLessThan(0.8);
  for (let i = 0; i < 5000; i++) q.step(1 / 60);
  expect(q.state.tier).not.toBe("low");
});
it("keeps explicit selection fixed until auto resumes", () => {
  const q = adaptive("low", "auto");
  q.select("high");
  for (let i = 0; i < 500; i++) q.step(0.07);
  expect(q.state).toEqual({ tier: "high", scale: 1 });
  q.select("auto");
  expect(q.state.tier).toBe("low");
});
