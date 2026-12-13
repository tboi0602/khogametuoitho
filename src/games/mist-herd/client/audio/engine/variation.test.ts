import { it, expect } from "vitest";
import { variation } from "./variation";
it("avoids consecutive copies and bounds pitch and gain", () => {
  const pick = variation(() => 0.98);
  let last = -1;
  for (let i = 0; i < 15; i++) {
    const { index, rate, gain } = pick("a", 3);
    expect(index).not.toBe(last);
    expect(index).toBeLessThan(3);
    expect(rate).toBeLessThanOrEqual(1.05);
    expect(gain).toBeLessThan(1.19);
    last = index;
  }
  expect(pick("b", 1).index).toBe(0);
});
