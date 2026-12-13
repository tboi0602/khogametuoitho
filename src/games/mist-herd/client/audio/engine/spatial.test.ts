import { expect, it } from "vitest";
import { spatial } from "./spatial";
it("keeps camera right positive while turning east and cuts at range", () => {
  expect(spatial({ x: 0, z: 0, yaw: 0 }, { x: 2, z: 0 }, 8, false).pan).toBe(1);
  expect(
    spatial({ x: 0, z: 0, yaw: Math.PI / 2 }, { x: 0, z: 2 }, 8, false).pan,
  ).toBe(1);
  expect(
    spatial({ x: 0, z: 0, yaw: Math.PI }, { x: 2, z: 0 }, 8, false).pan,
  ).toBe(-1);
  expect(spatial({ x: 0, z: 0, yaw: 0 }, { x: 8, z: 0 }, 8, false).gain).toBe(
    0,
  );
});
it("attenuates a closed cabin more than an open one", () => {
  const ear = { x: 0, z: 11, yaw: 0 },
    src = { x: 0, z: 15 };
  expect(spatial(ear, src, 13, false).hz).toBe(700);
  expect(spatial(ear, src, 13, true).gain).toBeGreaterThan(
    spatial(ear, src, 13, false).gain,
  );
});
