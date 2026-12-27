import { beforeAll, expect, it } from "vitest";
import { initPhysics, playerBit } from "../physics";
import { v3 } from "../math";
import { placeRagdoll } from "../ragdoll/body";
import { armories } from "./maps/armory";
import { items, kinds } from "./items";
import { removeLostWeapons, stockRacks } from "./spawner";
import { newRound, lineup } from "./round";
import { arenaFor } from "./build-arena";
import { acquire, held, launch, spawnWeapon } from "./handling";

beforeAll(() => initPhysics());
const arena = arenaFor("sky-archipelago", 10);
it("reserves every item for a single arena and mixes each tier independently", () => {
  const all = Object.values(armories).flatMap((t) => [...t.common, ...t.advanced, ...t.rare]);
  const weapons = kinds.filter(k => k !== "coal" && k !== "quarryCrate");
  expect(new Set(all)).toEqual(new Set(weapons));
  expect(all.length).toBe(weapons.length);
  for (const kind of kinds) expect(items[kind].mass).toBeGreaterThan(0);
});
it.each(Object.keys(armories) as (keyof typeof armories)[])(
  "matches loot to the effort needed to reach it in %s",
  (map) => {
    const a = arenaFor(map, 10);
    const r = newRound(a, [], 100, () => 0.25);
    try {
      const other = stockRacks(a, () => 0.8, r.world);
      expect(other.map((slot) => slot.kind)).not.toEqual(r.racks.map((slot) => slot.kind));
      for (const [i, slot] of r.racks.entries()) {
        const stand = a.drops[i];
        expect(armories[map][stand.tier]).toContain(slot.kind);
        expect(!!slot.glass).toBe(stand.locked);
        if (stand.locked) expect(stand.tier).toBe("advanced");
        if (stand.tier === "rare") expect(stand.at[1]).toBeGreaterThan(6);
      }
      expect(r.racks.filter((s) => s.glass)).toHaveLength(2);
      expect(a.drops.filter((s) => s.tier === "advanced" && !s.locked && s.at[1] >= 2.8)).toHaveLength(6);
      expect(a.drops.filter((s) => s.tier === "rare")).toHaveLength(4);
      expect(new Set(r.racks.map((s) => s.kind)).size).toBe(12);
    } finally {
      r.world.free();
    }
  },
);
it.each(Object.keys(armories) as (keyof typeof armories)[])(
  "allows immediate pickups on all four peaks in %s",
  (map) => {
    const a = arenaFor(map, 4);
    const players = lineup(a.starts.map((_, seat) => ({ id: String(seat), name: "Bạn", seat })));
    const r = newRound(a, players, 100, () => 0.5);
    try {
      const peaks = a.drops.flatMap((drop, i) => (drop.tier === "rare" ? [r.racks[i]] : []));
      for (const [i, f] of r.fighters.entries()) {
        const { x, y, z } = peaks[i].at;
        placeRagdoll(f.doll, v3(x, y - 1, z - 0.85), 0);
        f.pilot.input.yaw = f.pilot.facing = 0;
        f.pilot.input.left = true;
      }
      r.world.step();
      for (const [i, f] of r.fighters.entries()) {
        const kind = peaks[i].kind;
        acquire(r, f, "L");
        expect(held(r, f, "L")?.kind).toBe(kind);
        expect(peaks[i].kind).toBeNull();
      }
      expect(new Set(r.weapons.map((w) => w.kind))).toEqual(new Set(armories[map].rare));
    } finally {
      r.world.free();
    }
  },
);
it("keeps 10 collision groups distinct and lets the last player loot a stand exactly once", () => {
  const players = Array.from({ length: 10 }, (_, seat) => ({ id: String(seat), name: "Bạn", seat }));
  expect(new Set(players.map((p) => playerBit(p.seat))).size).toBe(10);
  const r = newRound(arena, lineup(players), 500, () => 0.4);
  try {
    const f = r.fighters[9];
    f.pilot.input.left = true;
    const slot = r.racks[0];
    slot.at = f.doll.part("lowerArmL").translation();
    const kind = slot.kind;
    expect(r.weapons).toHaveLength(0);
    acquire(r, f, "L");
    expect(held(r, f, "L")?.kind).toBe(kind);
    expect(slot.kind).toBeNull();
    launch(r, f);
    const body = r.weapons[0].body;
    body.setTranslation(v3(0, -12, 0), true);
    r.seconds = 120;
    removeLostWeapons(r, arena.killY);
    expect(body.isValid()).toBe(false);
    expect(slot.kind).toBeNull();
    expect(r.weapons).toHaveLength(0);
  } finally {
    r.world.free();
  }
});
it("keeps abandoned weapons on the ground even after a long round", () => {
  const r = newRound(arena, [], 100, Math.random);
  try {
    r.weapons.push(spawnWeapon(r.world, ++r.nextId, "fish", v3(0, 0.5, 0)));
    r.seconds = 180;
    removeLostWeapons(r, arena.killY);
    expect(r.weapons).toHaveLength(1);
  } finally {
    r.world.free();
  }
});
