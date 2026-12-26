import { afterEach, beforeAll, expect, it } from "vitest";
import { initPhysics } from "../physics";
import { v3 } from "../math";
import { handPoint } from "../ragdoll/arms";
import { placeRagdoll } from "../ragdoll/body";
import { beforeContact, impact, resolveHits } from "./combat";
import { damage, newHealth } from "./health";
import { acquire, held, latest, spawnWeapon } from "./handling";
import { soloRules, type SoloState } from "./rules";
import { items } from "./items";

beforeAll(() => initPhysics());
it.each(["stick", "brick", "pebble"] as const)("requires crouching/touching to pick up a %s from the ground", (kind) => {
  const r = begin(),
    f = r.fighters[0];
  r.weapons.push(spawnWeapon(r.world, 1, kind, v3(0, 0.23, -7)));
  // Walking upright looking straight ahead must not telekinetically grab small floor loot.
  f.pilot.input = { mx: 0, mz: 1, yaw: 0, pitch: 0.2, jump: false, left: true, right: false, crouch: false };
  for (let i = 0; i < 40; i++) soloRules.step(s, 1 / 60, i);
  expect(held(r, f, "L")).toBeFalsy();
  // Crouching (Z) and reaching down lets the hand touch and pick up the item.
  f.pilot.input = { mx: 0, mz: 1, yaw: 0, pitch: -0.95, jump: false, left: true, right: false, crouch: true };
  for (let i = 40; i < 200; i++) soloRules.step(s, 1 / 60, i);
  expect(held(r, f, "L")?.kind).toBe(kind);
});
let s: SoloState;
let active = false;
afterEach(() => {
  if (active) s.game.world.free();
  active = false;
});
function begin() {
  active = true;
  s = soloRules.create({
    matchId: "hit",
    settings: { mode: "solo", target: 3, maxHp: 100, map: "sky-ruins" },
    random: () => 0.1,
    players: [
      { id: "one", seat: 0, name: "An" },
      { id: "two", seat: 1, name: "Bình" },
    ],
  });
  s.game.phase = "fight";
  // Keep these close-range contact fixtures independent of spawn spacing and loot.
  s.game.racks = [];
  placeRagdoll(s.game.fighters[0].doll, v3(0, 0.05, -10), 0);
  placeRagdoll(s.game.fighters[1].doll, v3(0, 0.05, 10), Math.PI);
  return s.game;
}
it("distinguishes soft touches, damaging strikes and ring-out blows", () => {
  expect(impact("hammer", 3.19)).toBeNull();
  expect(impact("pipe", 6)?.amount).toBe(29);
  expect(impact("bat", 6)).toEqual({ amount: 11, kick: 8.1 });
  expect(impact("boulder", 50)?.amount).toBe(42);
  const h = newHealth();
  expect(damage(h, 15, 0)).toBe(15);
  expect(damage(h, 15, 0.34)).toBe(0);
  expect(damage(h, 15, 0.36)).toBe(15);
});
it("uses real contacts and pre-impact velocity to hit once and stun", () => {
  const r = begin();
  const target = r.fighters[1];
  const bat = spawnWeapon(r.world, 1, "bat", v3(0, 1.2, 8));
  bat.source = "one";
  bat.thrownUntil = 3;
  bat.body.setLinvel(v3(0, 0, 10), true);
  r.weapons.push(bat);
  for (let i = 0; i < 20; i++) soloRules.step(s, 1 / 60, i);
  expect(r.hits).toHaveLength(1);
  expect(target.health.hp).toBeLessThan(100);
  expect(target.health.stunnedUntil).toBeGreaterThan(0);
  expect(target.doll.part("pelvis").linvel().z).toBeGreaterThan(4);
});
it("a rotating tip deals damage even with a stationary centre", () => {
  const r = begin();
  const f = r.fighters[1];
  placeRagdoll(f.doll, v3(0, 0, 0), 0);
  const pipe = spawnWeapon(r.world, 1, "pipe", v3(-0.324, 1.22, -0.63));
  pipe.source = "one";
  pipe.thrownUntil = 3;
  pipe.body.setAngvel(v3(0, 12, 0), true);
  r.weapons.push(pipe);
  const motion = beforeContact(r);
  r.world.step();
  resolveHits(r, motion);
  expect(f.health.hp).toBeLessThan(100);
});
it("throws only the last pickup and ignores a repeated throw", () => {
  const r = begin(),
    f = r.fighters[0];
  f.pilot.input.left = f.pilot.input.right = true;
  for (const side of ["L", "R"] as const) {
    const pos = handPoint(f.doll, side);
    pos.z += 0.3;
    r.weapons.push(spawnWeapon(r.world, r.weapons.length + 1, "pebble", pos));
    acquire(r, f, side);
  }
  expect(latest(r, f)?.id).toBe(2);
  for (let i = 0; i < 2; i++) soloRules.apply(s, "one", { type: "throw", seq: 1, round: 1 }, 0);
  expect(held(r, f, "R")).toBeNull();
  expect(held(r, f, "L")?.id).toBe(1);
  expect(r.weapons[1].body.linvel().z).toBeGreaterThan(10);
});
it("applies a single impulse when both hands hold one item", () => {
  const r = begin(),
    f = r.fighters[0];
  f.pilot.input.left = f.pilot.input.right = true;
  const p = handPoint(f.doll, "L");
  const w = spawnWeapon(r.world, 1, "pebble", p);
  r.weapons.push(w);
  acquire(r, f, "L");
  w.body.setTranslation(handPoint(f.doll, "R"), true);
  acquire(r, f, "R");
  expect(held(r, f, "L")).toBe(held(r, f, "R"));
  soloRules.apply(s, "one", { type: "throw", seq: 1, round: 1 }, 0);
  expect(f.pilot.grips).toEqual({ L: null, R: null });
  expect(w.body.linvel().z).toBeGreaterThan(10 * items.pebble.throwSpeedMultiplier);
});
it("credits a lethal throw from the actual hand, including the weapon name", () => {
  const r = begin(),
    f = r.fighters[0],
    victim = r.fighters[1];
  placeRagdoll(victim.doll, v3(0.25, 0, -4), Math.PI);
  victim.health.hp = 5;
  f.pilot.input.left = true;
  f.pilot.input.pitch = 0;
  r.weapons.push(spawnWeapon(r.world, 1, "pebble", handPoint(f.doll, "L")));
  for (let i = 0; i < 45; i++) soloRules.step(s, 1 / 60, i);
  expect(held(r, f, "L")?.id).toBe(1);
  soloRules.apply(s, "one", { type: "throw", seq: 1, round: 1 }, 0);
  let sawHit = false;
  for (let i = 0; i < 60; i++) {
    soloRules.step(s, 1 / 60, i);
    if (r.hits.length > 0) sawHit = true;
  }
  expect(victim.out).toMatchObject({ by: "one", cause: "damage", weapon: "Đá nhỏ" });
  expect(r.winner).toBe("one");
  expect(f.person).toMatchObject({ kills: 1, deaths: 0 });
  expect(victim.person).toMatchObject({ kills: 0, deaths: 1 });
  expect(sawHit).toBe(true);
});
it("requires the hand to physically touch an item before picking it up", () => {
  const r = begin(), f = r.fighters[0];
  Object.assign(f.pilot.input, { left: true, yaw: 0, pitch: 0 });
  for (let i = 0; i < 90; i++) soloRules.step(s, 1 / 60, i);
  const hand = handPoint(f.doll, "L");
  // Out of hand touch range: must not grab.
  const stone = spawnWeapon(r.world, 1, "pebble", v3(hand.x, hand.y, hand.z + 0.65));
  r.weapons.push(stone);
  acquire(r, f, "L");
  expect(f.pilot.grips.L).toBeNull();
  // Right at the hand: touches and picks up cleanly.
  stone.body.setTranslation(v3(hand.x, hand.y, hand.z + 0.2), true);
  acquire(r, f, "L");
  expect(held(r, f, "L")).toBe(stone);
});
it("will not pick up an item through a wall", () => {
  const r = begin(),
    f = r.fighters[0];
  placeRagdoll(f.doll, v3(12, 0, 10.85), 0);
  r.world.step();
  f.pilot.input.left = true;
  r.weapons.push(spawnWeapon(r.world, 1, "brick", v3(12, 0.4, 13.05)));
  acquire(r, f, "L");
  expect(f.pilot.grips.L).toBeNull();
});
