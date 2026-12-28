import { beforeAll, expect, it } from "vitest";
import { initPhysics } from "../../physics";
import { soloRules } from "../rules";
import { moveFighterTo, startMuseumMatch } from "./test-match";

beforeAll(() => initPhysics());

it("swings gates and stalls inward and pauses the leaf before it can launch a player", () => {
  const s = startMuseumMatch([{id:"a", name:"A", seat:0}, {id:"b", name:"B", seat:1}], {npcCount:4});
  const r = s.game, m = r.museum!;
  try {
    const stall = m.spec.wc.stalls[1];
    moveFighterTo(s, "a", stall.doorAt.x + 1, 0, stall.doorAt.z);
    moveFighterTo(s, "b", 0, 0, 0);
    m.jailDoorOpen = m.exitOpen = m.wcStallOpen[1] = true;
    const tick = () => { for (let i = 0; i < 120; i++) soloRules.step(s, 1/60, 0); };
    tick();
    expect(m.jailDoorBody.translation().x).toBeLessThan(m.spec.jail.barsX - 1);
    expect(m.exitDoors.every(door => door.translation().z < m.spec.halfD - 1)).toBe(true);
    expect(m.wcStallBodies[1].translation().x).toBeGreaterThan(stall.doorAt.x);
    expect(m.wcStallAngles[1]).toBeLessThan(1.45);
    expect(r.fighters[0].doll.part("pelvis").translation().x).toBeCloseTo(stall.doorAt.x + 1, 0);
    moveFighterTo(s, "a", 0, 0, 4);
    tick();
    expect(m.wcStallAngles[1]).toBeCloseTo(Math.PI / 2);
    m.wcStallOpen[1] = false;
    moveFighterTo(s, "a", stall.doorAt.x + 1, 0, stall.doorAt.z);
    tick();
    expect(m.wcStallAngles[1]).toBeGreaterThan(0.1);
    moveFighterTo(s, "a", 0, 0, 4);
    tick();
    expect(m.wcStallAngles[1]).toBe(0);
  } finally { r.world.free(); }
});

it.each([2, 9])("lets %i computer officers leave the jail and patrol the museum", {timeout: 20000}, policeCount => {
  const s = startMuseumMatch([{id:"a",name:"A",seat:0},{id:"dummy-1",name:"B",seat:1}],{policeCount, npcCount:4});
  const r = s.game, m = r.museum!;
  try {
    const bot = r.fighters.find(f => f.person.id === "dummy-1")!;
    const officers = [bot.doll, ...m.npcs.filter(n => n.kind === "officer").map(n => n.doll!)];
    expect(officers).toHaveLength(policeCount);
    for (let i = 0; i < (policeCount === 2 ? 540 : 1000); i++) {
      soloRules.step(s, 1/60, 0);
    }
    for (const officer of officers) {
      expect(officer.part("pelvis").translation().x).toBeGreaterThan(-m.spec.halfW);
    }
  } finally { r.world.free(); }
});
