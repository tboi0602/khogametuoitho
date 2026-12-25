import { beforeAll, expect, it } from "vitest";
import { initPhysics, RAPIER } from "../../physics";
import { add, qIdentity, v3 } from "../../math";
import { arenaFor, buildArena, layouts } from "../build-arena";
import { construction } from "./construction";

beforeAll(() => initPhysics());

it.each(Object.values(layouts).flatMap((base) => Array.from({ length: 9 }, (_, i) => arenaFor(base.id, i + 2))))(
  "keeps spawns and loot above real, unobstructed surfaces in $id",
  (arena) => {
    const world = buildArena(arena);
    try {
      world.step();
      const factor = 3 + (arena.starts.length - 2) / 8;
      expect(arena.pieces[0].size[0]).toBeCloseTo(layouts[arena.id].pieces[0].size[0] * factor);
      expect(arena.pieces[0].size[2]).toBeCloseTo(layouts[arena.id].pieces[0].size[2] * factor);
      const starts = arena.starts.map((pos) => v3(...pos));
      for (const pos of [...starts, ...arena.drops.map((d) => v3(...d.at))]) {
        const hit = world.castRay(new RAPIER.Ray(add(pos, v3(0, 0.4, 0)), v3(0, -1, 0)), 0.6, true);
        expect(hit?.timeOfImpact, JSON.stringify(pos)).toBeCloseTo(0.4, 1);
        const obstacle = world.intersectionWithShape(
          add(pos, v3(0, 1.08, 0)),
          qIdentity(),
          new RAPIER.Cuboid(0.5, 1, 0.5),
        );
        expect(obstacle, JSON.stringify(pos)).toBeNull();
      }
    } finally {
      world.free();
    }
  },
);
it("allows a throw through the open container but blocks a side shot", () => {
  const world = buildArena(construction);
  try {
    world.step();
    expect(world.castRay(new RAPIER.Ray(v3(4.7, 1.3, 0), v3(0, 0, 1)), 7.4, true)).toBeNull();
    expect(world.castRay(new RAPIER.Ray(v3(4.7, 1.3, 4), v3(1, 0, 0)), 3, true)?.timeOfImpact).toBeCloseTo(1.41);
  } finally {
    world.free();
  }
});
