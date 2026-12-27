import { beforeAll, expect, it } from "vitest";
import { initPhysics, RAPIER } from "../../physics";
import { add, qIdentity, v3 } from "../../math";
import { arenaFor, buildArena, layouts } from "../build-arena";
import { construction } from "./construction";
import { isSurvival } from "../../mode";

beforeAll(() => initPhysics());

it.each(Object.values(layouts).filter(base => isSurvival(base.id)).flatMap((base) => Array.from({ length: 9 }, (_, i) => arenaFor(base.id, i + 2))))(
  "keeps spawns and loot above real, unobstructed surfaces in $id",
  (arena) => {
    const world = buildArena(arena);
    try {
      world.step();
      const factor = 3 + (arena.starts.length - 2) / 8;
      expect(arena.pieces[0].size[0]).toBeCloseTo(layouts[arena.id].pieces[0].size[0] * factor);
      expect(arena.pieces[0].size[2]).toBeCloseTo(layouts[arena.id].pieces[0].size[2] * factor);
      const starts = arena.starts.map((pos) => v3(...pos));
      for (const start of starts) {
        const near = arena.drops.filter(
          (d) => d.tier === "common" && Math.hypot(start.x - d.at[0], start.z - d.at[2]) <= 3.01,
        );
        expect(near).toHaveLength(1);
      }
      for (const {
        entry: [x, y, z],
        heading,
        name,
      } of arena.ascents) {
        const peak = arena.drops.find((d) => d.landmark === name)!;
        expect(peak).toMatchObject({ locked: false, tier: "rare" });
        expect(peak.at[1] - y).toBeGreaterThan(6);
        const yaw = (heading * Math.PI) / 2;
        const floorAt = (d: number) =>
          world.castRay(
            new RAPIER.Ray(v3(x + Math.sin(yaw) * d, y + 0.3, z + Math.cos(yaw) * d), v3(0, -1, 0)),
            30,
            true,
          );
        expect(floorAt(-1.5)?.timeOfImpact).toBeCloseTo(0.3, 1);
        expect(floorAt(0.5)).toBeNull();
        expect(floorAt(2)?.timeOfImpact).toBeCloseTo(0.3, 1);
      }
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

it("gives pitched hut roofs and floor props solid colliders so characters never clip through them", () => {
  const arch = arenaFor("sky-archipelago", 2);
  const world = buildArena(arch);
  try {
    world.step();
    const roof = arch.pieces.find((p) => p.kind === "roof")!;
    // Ray straight down onto the pitched roof apex must hit near peak (y ≈ 4.06), not sink to flat slab (y ≈ 2.68).
    const hit = world.castRay(new RAPIER.Ray(v3(roof.at[0], 6, roof.at[2]), v3(0, -1, 0)), 6, true);
    expect(hit).not.toBeNull();
    expect(6 - hit!.timeOfImpact).toBeGreaterThan(3.8);
  } finally {
    world.free();
  }
  const site = arenaFor("floating-construction", 2);
  const siteWorld = buildArena(site);
  try {
    siteWorld.step();
    const pallet = site.props.find((p) => p.kind === "brick-pallet")!;
    const hit = siteWorld.castRay(new RAPIER.Ray(v3(pallet.at[0], 3, pallet.at[2]), v3(0, -1, 0)), 3, true);
    expect(hit).not.toBeNull();
    expect(3 - hit!.timeOfImpact).toBeGreaterThan(0.8);
  } finally {
    siteWorld.free();
  }
});
