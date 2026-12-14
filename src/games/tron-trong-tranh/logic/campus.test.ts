import { it, expect } from "vitest";
import { world, overlap, wall } from "./maps/world";
const { blocks, nearby } = world();
import { movePlayer, spawnMotion } from "./movement";
import { campusArea } from "./campus";

it.each([
  [5.3, -3.7, 0, -1],
  [5.3, 3.7, 0, 1],
  [-5.8, 0, -1, 0],
  [13.8, 0, 1, 0],
])("lets a hunter walk through the passage at %s, %s", (x, z, dx, dz) => {
  const p = { ...spawnMotion(), x, z, yaw: 0 };
  for (let i = 0; i < 60; i++)
    movePlayer(
      p,
      { dx, dz, ttl: 1, run: false, jump: false, crouch: false },
      [],
      p,
      1 / 60,
    );
  expect(p.x).toBeCloseTo(x + 2.85 * dx);
  expect(p.z).toBeCloseTo(z + 2.85 * dz);
  expect(campusArea(p.x, p.z)).not.toEqual(campusArea(x, z));
  expect(wall({ x, y: 1, z }, { x: dx, y: 0, z: dz })).toBeGreaterThan(2.85);
});
it("keeps nearby collision queries equivalent to scanning the entire campus", () => {
  let errors = 0;
  for (let x = -15; x <= 23; x += 0.74)
    for (let z = -13; z <= 13; z += 0.74) {
      const body = { x, y: 0.65, z, w: 0.5, h: 1.3, d: 0.5, color: 0 };
      const blocked = (b: typeof body) => b.y > 0 && overlap(body, b);
      if (nearby(x, z).some(blocked) !== blocks.some(blocked)) errors++;
    }
  expect(errors).toBe(0);
});
it("has a continuous route around the original rooms while keeping the perimeter closed", () => {
  for (const x of [-8.2, 16.1])
    for (const z of [-6.23, 6.23]) {
      expect(
        wall({ x, y: 1, z }, { x: x < 0 ? 1 : -1, y: 0, z: 0 }),
      ).toBeGreaterThan(24);
      expect(
        wall({ x, y: 1, z }, { x: 0, y: 0, z: z < 0 ? 1 : -1 }),
      ).toBeGreaterThan(12);
    }
  expect(wall({ x: 0, y: 1, z: -12 }, { x: 0, y: 0, z: -1 })).toBeCloseTo(1);
});
