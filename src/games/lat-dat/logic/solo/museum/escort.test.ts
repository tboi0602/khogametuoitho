import { beforeAll, expect, it } from "vitest";
import { initPhysics, RAPIER, worldGroups } from "../../physics";
import { add, length, rotate, sub } from "../../math";
import { placeRagdoll } from "../../ragdoll/body";
import { handPoint } from "../../ragdoll/arms";
import { soloRules } from "../rules";
import { palmSeat } from "./carry";
import { act, moveFighterTo, startMuseumMatch } from "./test-match";

beforeAll(() => initPhysics());

it.each(["captive", "officer"])("keeps both hands in contact when an obstacle blocks the %s", blocked => {
  const s = startMuseumMatch([{id: "a", seat: 0, name: "A"}, {id: "b", seat: 1, name: "B"}], {npcCount: 4});
  const r = s.game, m = r.museum!;
  try {
    const cop = r.fighters.find(f => m.roles.get(f.person.id)?.role === "police")!;
    const thief = r.fighters.find(f => f !== cop)!;
    const id = cop.person.id;
    moveFighterTo(s, id, 0, 0, 0);
    moveFighterTo(s, thief.person.id, 0, 0, 1.3);
    cop.pilot.input.yaw = 0;
    cop.pilot.facing = 0;
    for (let i = 0; i < 12; i++) soloRules.step(s, 1/60, 0);
    expect(m.carries).toHaveLength(0);
    act(s, id, {type: "throw", seq: 1, round: s.round});
    const y = blocked === "captive" ? 3.15 : 0.65;
    r.world.createCollider(RAPIER.ColliderDesc.cuboid(3, 1, 0.2).setTranslation(0, y, 2.8).setCollisionGroups(worldGroups));
    for (let i = 0; i < 240; i++) {
      if (i >= 80) {
        cop.pilot.input.mz = 1;
        cop.pilot.input.sprint = true;
      }
      soloRules.step(s, 1/60, 0);
      if (i < 75) continue;
      for (const side of ["L", "R"] as const) {
        const body = thief.doll.part(side === "L" ? "chest" : "pelvis");
        const contact = add(body.translation(), rotate(body.rotation(), palmSeat(side)));
        expect(length(sub(handPoint(cop.doll, side), contact))).toBeLessThan(0.045);
      }
      expect(cop.doll.part("pelvis").translation().y).toBeLessThan(1);
    }
    const cp = cop.doll.part("pelvis").translation();
    const tp = thief.doll.part("pelvis").translation();
    expect(cp.z).toBeGreaterThan(1.5);
    expect(Math.max(tp.z, cp.z)).toBeLessThan(3.1);
    expect(Math.abs(tp.z - cp.z)).toBeLessThan(0.55);
    const grips = [...m.carries[0].grips];
    expect(grips).toHaveLength(2);
    act(s, id, {type: "throw", seq: 2, round: s.round});
    expect(m.carries).toHaveLength(0);
    expect(grips.every(g => !r.world.impulseJoints.contains(g.joint.handle))).toBe(true);
  } finally {
    r.world.free();
  }
});

it("can turn and carry a thief through the open jail gate", () => {
  const s = startMuseumMatch([{id: "a", seat: 0, name: "A"}, {id: "b", seat: 1, name: "B"}], {npcCount: 4});
  const r = s.game, m = r.museum!;
  try {
    const cop = r.fighters.find(f => m.roles.get(f.person.id)?.role === "police")!;
    const thief = r.fighters.find(f => f !== cop)!;
    const {barsX, corridorZ} = m.spec.jail;
    const x = barsX + 3.45;
    placeRagdoll(cop.doll, {x, y:0, z:corridorZ}, 0);
    placeRagdoll(thief.doll, {x, y:0, z:corridorZ - 1.45}, 0);
    m.jailDoorOpen = true;
    cop.pilot.facing = cop.pilot.input.yaw = Math.PI;
    act(s, cop.person.id, {type:"throw", seq:1, round:s.round});
    for (let i = 0; i < 335; i++) {
      if (i >= 78) cop.pilot.input.yaw = -Math.PI / 2;
      if (i >= 145) cop.pilot.input.mz = 1;
      soloRules.step(s, 1/60, 0);
      if (i > 78) expect(m.carries[0]?.grips.every(g => g.locked)).toBe(true);
    }
    expect(cop.doll.part("pelvis").translation().x).toBeLessThan(barsX - 1);
    expect(thief.doll.part("pelvis").translation().x).toBeLessThan(barsX - 1);
  } finally {r.world.free();}
});
