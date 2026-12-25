import { beforeAll, expect, it } from "vitest";
import { initPhysics, playerBit } from "../physics";
import { v3 } from "../math";
import { armories } from "./maps/armory";
import { items, kinds } from "./items";
import { removeLostWeapons, stockRacks } from "./spawner";
import { newRound, lineup } from "./round";
import { arenaFor } from "./build-arena";
import { acquire, held, launch, spawnWeapon } from "./handling";

beforeAll(() => initPhysics());
const arena = arenaFor("sky-archipelago", 10);
it("reserves every item for a single arena and mixes each tier independently", () => {
  const all = Object.values(armories).flatMap((t) => [...t.open, ...t.rare]);
  expect(new Set(all)).toEqual(new Set(kinds));
  expect(all.length).toBe(kinds.length);
  for (const kind of kinds) expect(items[kind].mass).toBeGreaterThan(0);
});
it.each(Object.keys(armories) as (keyof typeof armories)[])("stocks a single central store in %s", (map) => {
  const a = arenaFor(map, 10);
  const r = newRound(a, [], 100, () => 0.25);
  try {
    const other = stockRacks(a, () => 0.8, r.world);
    expect(other.map((slot) => slot.kind)).not.toEqual(r.racks.map((slot) => slot.kind));
    for (const slot of r.racks) {
      expect(Math.hypot(slot.at.x, slot.at.z)).toBeLessThan(7);
      expect(slot.glass ? armories[map].rare : armories[map].open).toContain(slot.kind);
    }
    expect(r.racks.filter((s) => s.glass)).toHaveLength(4);
    expect(new Set(r.racks.map((s) => s.kind)).size).toBe(10);
  } finally {
    r.world.free();
  }
});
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
