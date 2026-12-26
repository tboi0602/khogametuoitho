import { beforeAll, expect, it } from "vitest";
import { initPhysics } from "../physics";
import { v3 } from "../math";
import { handPoint } from "../ragdoll/arms";
import { placeRagdoll } from "../ragdoll/body";
import { soloRules } from "./rules";
import { acquire, launch, spawnWeapon } from "./handling";

beforeAll(() => initPhysics());

it("detonates a thrown bomb and launches nearby enemies far away for ring-outs", () => {
  const s = soloRules.create({
    settings: { mode: "solo", target: 3, maxHp: 200, map: "floating-construction" },
    matchId: "bomb-blast",
    random: () => 0,
    players: [
      { id: "a", name: "An", seat: 0 },
      { id: "b", name: "Bình", seat: 1 },
    ],
  });
  const r = s.game;
  try {
    r.phase = "fight";
    const [attacker, target] = r.fighters;
    placeRagdoll(attacker.doll, v3(0, 0.05, -4), 0);
    placeRagdoll(target.doll, v3(0, 0.05, 1.5), Math.PI);
    r.world.step();
    attacker.pilot.input.yaw = attacker.pilot.facing = 0;
    attacker.pilot.input.pitch = 0.05;
    attacker.pilot.input.left = true;

    const hand = handPoint(attacker.doll, "L");
    const bomb = spawnWeapon(r.world, ++r.nextId, "bomb", v3(hand.x, hand.y + 0.08, hand.z + 0.22));
    r.weapons.push(bomb);
    r.world.step();
    acquire(r, attacker, "L");
    launch(r, attacker);
    expect(bomb.fuseAt).toBeDefined();

    const startZ = target.doll.part("pelvis").translation().z;
    let blasted = false;
    for (let i = 0; i < 120; i++) {
      soloRules.step(s, 1 / 60, i);
      if (r.hits.some((h) => h.blast && h.blast > 4)) blasted = true;
    }
    expect(blasted).toBe(true);
    expect(target.health.hp).toBeLessThan(200);
    expect(target.health.lastPush).toBe("a");
    // Bomb shockwave must knock the opponent strongly backward (high ring-out push).
    expect(target.doll.part("pelvis").translation().z - startZ).toBeGreaterThan(3.5);
  } finally {
    r.world.free();
  }
});

it("propels a thrown firework rocket forward and blasts enemies on impact", () => {
  const s = soloRules.create({
    settings: { mode: "solo", target: 3, maxHp: 200, map: "sky-archipelago" },
    matchId: "rocket-blast",
    random: () => 0,
    players: [
      { id: "a", name: "An", seat: 0 },
      { id: "b", name: "Bình", seat: 1 },
    ],
  });
  const r = s.game;
  try {
    r.phase = "fight";
    const [attacker, target] = r.fighters;
    // Wide-open central island axis along +X (clear of the north/south grass ridges).
    placeRagdoll(attacker.doll, v3(-10, 0.05, 0), Math.PI / 2);
    placeRagdoll(target.doll, v3(-3, 0.05, 0), -Math.PI / 2);
    r.world.step();
    attacker.pilot.input.yaw = attacker.pilot.facing = Math.PI / 2;
    attacker.pilot.input.pitch = -0.02;
    attacker.pilot.input.left = true;

    const hand = handPoint(attacker.doll, "L");
    const rocket = spawnWeapon(r.world, ++r.nextId, "rocket", v3(hand.x + 0.2, hand.y + 0.08, hand.z));
    r.weapons.push(rocket);
    r.world.step();
    acquire(r, attacker, "L");
    launch(r, attacker);
    expect(rocket.thrust).toBeDefined();

    const startX = target.doll.part("pelvis").translation().x;
    let blasted = false;
    for (let i = 0; i < 120; i++) {
      soloRules.step(s, 1 / 60, i);
      if (r.hits.some((h) => h.blast && h.blast > 4)) blasted = true;
    }
    expect(blasted).toBe(true);
    expect(target.health.hp).toBeLessThan(200);
    expect(target.doll.part("pelvis").translation().x - startX).toBeGreaterThan(3.5);
  } finally {
    r.world.free();
  }
});
