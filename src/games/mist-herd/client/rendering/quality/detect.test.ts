import { expect, it } from "vitest";
import { detect } from "./detect";
import { tiers, preference, saveMode } from "./tiers";
it("limits mobile, low memory and software devices even on high core counts", () => {
  const pc = {
    mobile: false,
    cores: 12,
    memory: 16,
    gpu: "GeForce RTX",
    pixels: 2e6,
  };
  expect(detect(pc)).toBe("high");
  expect(detect({ ...pc, gpu: "Iris Xe" })).toBe("medium");
  for (const scenario of [
    { mobile: true },
    { cores: 2 },
    { memory: 2 },
    { gpu: "SwiftShader" },
  ])
    expect(detect({ ...pc, ...scenario })).toBe("low");
  expect(Object.values(tiers).map((t) => t.dpr)).toEqual([1, 1.25, 1.5]);
  expect(Object.values(tiers).filter((t) => t.post)).toHaveLength(1);
});
it("allows blocked storage", () => {
  saveMode("high");
  expect(preference()).toBe("auto");
});
