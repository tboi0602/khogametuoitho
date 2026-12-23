import { it, expect } from "vitest";
import { whistleMix } from "./whistle";
it("rotates the stereo image with the player and attenuates across floors", () => {
  const ear = { x: 0, y: 1, z: 0 },
    right = { ...ear, x: 5 };
  expect(whistleMix(right, ear, 0).pan).toBe(1);
  expect(whistleMix(right, ear, Math.PI).pan).toBe(-1);
  expect(whistleMix(right, ear, Math.PI / 2).pan).toBeCloseTo(0);
  expect(whistleMix({ ...right, y: 12 }, ear, 0).volume).toBeLessThan(
    whistleMix(right, ear, 0).volume,
  );
  expect(whistleMix({ ...right, x: 40 }, ear, 0).volume).toBeLessThan(0.1);
});
