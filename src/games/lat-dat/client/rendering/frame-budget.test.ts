import { expect, it } from "vitest";
import { frameBudget, sceneRatio } from "./frame-budget";

it("ignores one hitch and background gaps, steps down under sustained load and recovers slowly", () => {
  const budget = frameBudget();
  const feed = (frames: number, seconds: number) => {
    for (let i = 0; i < frames; i++) budget.sample(seconds);
  };
  feed(48, 1 / 60);
  budget.sample(0.14);
  feed(48, 1 / 60);
  budget.sample(3);
  expect(budget.scale).toBe(1);
  feed(45, 0.034);
  expect(budget.scale).toBe(0.86);
  feed(240, 1 / 60);
  expect(budget.scale).toBe(0.86);
  feed(140, 1 / 60);
  expect(budget.scale).toBe(1);
});

it("limits high-DPI targets but keeps small views and normal 1080p at native size", () => {
  expect(sceneRatio(1920, 1080, 1, "medium", 1)).toBe(1);
  expect(sceneRatio(640, 360, 1, "low", 0.65)).toBe(1);
  const ratio = sceneRatio(2560, 1440, 2, "high", 1);
  expect(2560 * 1440 * ratio ** 2).toBeCloseTo(3_700_000);
  expect(sceneRatio(1920, 1080, 1, "medium", 0.74)).toBe(0.74);
});
