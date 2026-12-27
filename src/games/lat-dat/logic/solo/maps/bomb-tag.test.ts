import { beforeAll, expect, it } from "vitest";
import { RAPIER, initPhysics, solidQueryGroups } from "../../physics";
import { v3 } from "../../math";
import { bombSizeOptions } from "../../mode";
import { buildArena } from "../build-arena";
import { bombTagArena, mineStarts } from "./bomb-tag";

beforeAll(() => initPhysics());

it.each(bombSizeOptions)("keeps the %s quarry solid and starts clear of obstacles as the arena shrinks", (size) => {
  const arena = bombTagArena(10, size);
  const world = buildArena(arena);
  world.step();
  for (const kind of ["sandstone", "cart", "crystal", "rock", "timber", "pillar", "step", "cargo", "stone"]) {
    const objects = arena.pieces.filter((p) => p.kind === kind);
    expect(objects.length).toBeGreaterThan(0);
    for (const piece of objects) {
      const origin = v3(...piece.at);
      const hit = world.castRay(new RAPIER.Ray(origin, v3(0, 1, 0)), 0.05, true, undefined, solidQueryGroups);
      expect(hit?.timeOfImpact, JSON.stringify(piece)).toBe(0);
    }
  }
  const { half, minHalf } = arena.bombMine!;
  // The two side walls used to extend across z=0 and block every launch pad.
  for (const pad of arena.pieces.filter((p) => p.kind === "pad")) {
    const [x, , z] = pad.at;
    expect(
      world.intersectionWithShape(
        v3(x, 1.1, z),
        { x: 0, y: 0, z: 0, w: 1 },
        new RAPIER.Cuboid(1.1, 1, 1.1),
        undefined,
        solidQueryGroups,
      ),
    ).toBeNull();
  }
  for (const dir of [-1, 1]) {
    const rim = world.castRay(new RAPIER.Ray(v3(0, 1, 0), v3(dir, 0, 0)), half + 1, true, undefined, solidQueryGroups);
    expect(rim?.timeOfImpact).toBeCloseTo(half);
  }
  for (let n = 2; n <= 10; n++)
    for (let limit = minHalf + 2.5; limit <= half; limit += 0.5) {
      const spawns = mineStarts(arena.pieces, n, limit);
      expect(spawns).toHaveLength(n);
      for (const [x, y, z] of spawns) {
        expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThan(limit - 0.8);
        expect(spawns.filter(([a, , b]) => Math.hypot(x - a, z - b) < 2)).toHaveLength(1);
        expect(
          world.intersectionWithShape(
            v3(x, y + 1, z),
            { x: 0, y: 0, z: 0, w: 1 },
            new RAPIER.Cuboid(0.45, 0.95, 0.45),
            undefined,
            solidQueryGroups,
          ),
        ).toBeNull();
      }
    }
  world.free();
});
