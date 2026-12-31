import { beforeAll, describe, expect, it } from "vitest";
import { defaultLook } from "../../look";
import { schoolSettings } from "../../mode";
import { initPhysics } from "../../physics";
import { STAND_HEIGHT } from "../../ragdoll/anatomy";
import { rotate, v3 } from "../../math";
import { fittings } from "../maps/school/fittings";
import { gate, grounds, point } from "../maps/school/plan";
import { structures } from "../maps/school/structures";
import { walkSpace } from "../maps/school/walk";
import { isCeremonyGrabbed } from "./ceremony";
import { idle, SCHOOL_DOLL_SCALE } from "./movement";
import { schoolRules as rules, type Person } from "./rules";
import { createTeacherPatrol, stepTeacherPatrol } from "./teacher-patrol";
import { stillHiding } from "./view";

function teleportDoll(p: Person, x: number, y: number, z: number) {
  if (!p.doll) return;
  const cur = p.doll.part("pelvis").translation();
  const dx = x - cur.x;
  const dy = y + STAND_HEIGHT * SCHOOL_DOLL_SCALE + 0.02 - cur.y;
  const dz = z - cur.z;
  for (const body of p.doll.bodies) {
    const pos = body.translation();
    body.setTranslation(v3(pos.x + dx, pos.y + dy, pos.z + dz), true);
    body.setLinvel(v3(), true);
    body.setAngvel(v3(), true);
  }
  p.x = x;
  p.y = y;
  p.z = z;
}

function setup() {
  const parts = structures();
  const props = fittings();
  const space = walkSpace(parts, props);
  const players = [
    { id: "0", name: "Bạn 0", seat: 0 },
    { id: "1", name: "Bạn 1", seat: 1 },
  ];
  const state = rules.create({
    settings: { ...schoolSettings(), space, parts, props },
    matchId: "ceremony-test",
    players,
    random: () => 0,
  });
  rules.apply(state, "0", { type: "ready", look: defaultLook(0) }, 0);
  rules.apply(state, "0", { type: "start", round: 0 }, 0);
  state.seconds = 0.01;
  rules.step(state, 1 / 60, 100);
  return { state, space };
}

describe("school open gates, physical Đội Nghi Lễ & cycling teacher", () => {
  beforeAll(async () => {
    await initPhysics();
  });

  it("allows stepping out through the front gate into the flower-bed apron, but blocks going past the apron or over perimeter walls", () => {
    const { state } = setup();
    try {
      const me = state.people[0];
      const pedGate = point(gate, gate.path, -1.6);
      teleportDoll(me, pedGate.x, 0, pedGate.z);
      // Sprint east (+X, yaw = +PI/2) straight out through the open Cổng học sinh into the front flower-bed apron!
      const sprintOut = { ...idle, mz: 1, sprint: true, yaw: Math.PI / 2, pitch: -0.05 };
      for (let i = 0; i < 240; i++) {
        rules.apply(state, me.id, { type: "move", round: 1, input: sprintOut }, 200 + i * 17);
        rules.step(state, 1 / 60, 200 + i * 17);
      }
      const pos = me.doll!.part("pelvis").translation();
      expect(pos.x).toBeGreaterThan(gate.x + 3.5);
      expect(pos.x).toBeLessThanOrEqual(gate.x + gate.apron + 0.15);
      expect(pos.y).toBeGreaterThan(0.35);

      // Even if a player launches high next to the north perimeter wall, the anti-climb boundary keeps them inside!
      teleportDoll(me, 10, 3.2, grounds.north + 1.2);
      const sprintNorth = { ...idle, mz: 1, sprint: true, yaw: Math.PI, pitch: 0 };
      for (let i = 0; i < 90; i++) {
        rules.apply(state, me.id, { type: "move", round: 1, input: sprintNorth }, 5000 + i * 17);
        rules.step(state, 1 / 60, 5000 + i * 17);
      }
      const northPos = me.doll!.part("pelvis").translation();
      expect(northPos.z).toBeGreaterThanOrEqual(grounds.north - 0.15);
    } finally {
      state.physics.world.free();
    }
  });

  it("spawns 13 staggered ceremonial NPCs (1 flag, 2 escorts, 5 trumpeters front, 5 drummers back w/ 1 big bass drum) with sleep optimization & return-to-spot", () => {
    const { state } = setup();
    try {
      expect(state.ceremony).toHaveLength(13);
      expect(state.ceremony.filter((m) => m.role === "flag")).toHaveLength(1);
      expect(state.ceremony.filter((m) => m.role === "escort")).toHaveLength(2);
      const drums = state.ceremony.filter((m) => m.role === "drum");
      const trumpets = state.ceremony.filter((m) => m.role === "trumpet");
      expect(drums).toHaveLength(5);
      expect(trumpets).toHaveLength(5);
      expect(drums.filter((d) => d.bigDrum)).toHaveLength(1);
      // Kèn đứng trên (smaller z, closer to front), Trống đứng sau so le (larger z, with 1 big bass drum!)
      expect(drums[0].homeZ).toBeGreaterThan(trumpets[0].homeZ);
      for (const t of trumpets) {
        expect(drums.every((d) => Math.abs(d.homeX - t.homeX) >= 0.9)).toBe(true);
      }

      // Ceremonial NPCs must never pollute hide-and-seek player counts or scoreboard
      expect(stillHiding(state)).toHaveLength(1);
      const view = rules.getPlayerView(state, "0");
      expect(view.scores).toHaveLength(2);
      expect(view.ceremony).toHaveLength(13);

      // 0. When players are far away, idle ceremony members settle into Rapier sleep (0ms CPU!)
      //    AND their arms MUST already be held in their ceremonial poses (flag upright, sticks over drum, hands up for trumpet)!
      for (let i = 0; i < 110; i++) rules.step(state, 1 / 60, 200 + i * 17);
      expect(state.ceremony.filter((m) => m.sleeping).length).toBeGreaterThanOrEqual(10);
      const flagMember = state.ceremony.find((m) => m.role === "flag")!;
      const flagPoleUp = rotate(flagMember.doll.part("lowerArmR").rotation(), v3(0, 0, 1));
      const drumStickFwd = rotate(drums[0].doll.part("lowerArmR").rotation(), v3(0, -1, 0));
      const trumpetArmFwd = rotate(trumpets[0].doll.part("lowerArmR").rotation(), v3(0, -1, 0));
      expect(flagPoleUp.y, `flag pole up vector: ${JSON.stringify(flagPoleUp)}`).toBeGreaterThan(0.8);
      expect(drumStickFwd.z, `drum stick forward (-Z): ${JSON.stringify(drumStickFwd)}`).toBeLessThan(-0.7);
      expect(trumpetArmFwd.y, `trumpet forearm raised: ${JSON.stringify(trumpetArmFwd)}`).toBeGreaterThan(0.35);

      // 1. Displace the big-bass drummer 3.2m away (as if dragged away by a player) -> wakes & physically walks back!
      const bigDrummer = drums.find((d) => d.bigDrum)!;
      for (const body of bigDrummer.doll.bodies) {
        const bp = body.translation();
        body.setTranslation(v3(bp.x, bp.y, bp.z - 3.2), true);
        body.setLinvel(v3(), true);
      }
      for (let i = 0; i < 240; i++) {
        rules.step(state, 1 / 60, 2000 + i * 17);
      }
      const returned = bigDrummer.doll.part("pelvis").translation();
      expect(Math.hypot(returned.x - bigDrummer.homeX, returned.z - bigDrummer.homeZ)).toBeLessThan(0.75);

      // 2. Player reaching out with Left/Right mouse right beside the flag-bearer can physically grab them!
      const me = state.people[0];
      const flagBearer = state.ceremony.find((m) => m.role === "flag")!;
      const fbPos = flagBearer.doll.part("pelvis").translation();
      teleportDoll(me, fbPos.x, 0, fbPos.z - 0.55);
      const grabInput = { ...idle, left: true, right: true, yaw: 0, pitch: 0 };
      let grabbed = false;
      for (let i = 0; i < 45; i++) {
        rules.apply(state, me.id, { type: "move", round: 1, input: grabInput }, 6000 + i * 17);
        rules.step(state, 1 / 60, 6000 + i * 17);
        if (isCeremonyGrabbed(flagBearer, [me.pilot!])) {
          grabbed = true;
          break;
        }
      }
      expect(grabbed).toBe(true);
    } finally {
      state.physics.world.free();
    }
  });

  it("cycles Cô Giáo smoothly around a completely obstacle-free schoolyard loop", () => {
    const { state, space } = setup();
    try {
      // Sample a full loop of the patrol path and verify every position sits on clear flat courtyard paving!
      const patrol = createTeacherPatrol();
      for (let i = 0; i < 220; i++) {
        stepTeacherPatrol(patrol, [], 0.25);
        expect(
          space.floorAt(patrol.x, patrol.z, 0),
          `patrol step ${i} at (${patrol.x.toFixed(1)}, ${patrol.z.toFixed(1)}) should be clear`,
        ).toBe(0);
      }

      // Live rules simulation advances teacher pose, spinning wheels & synced kinematic Rapier collider
      const startX = state.teacher.x;
      const startZ = state.teacher.z;
      for (let i = 0; i < 120; i++) rules.step(state, 1 / 60, 2000 + i * 17);
      const moved = Math.hypot(state.teacher.x - startX, state.teacher.z - startZ);
      expect(moved).toBeGreaterThan(4.0);
      expect(state.teacher.wheel).toBeGreaterThan(4.0);
      const bodyPos = state.physics.teacherBody.translation();
      expect(bodyPos.x).toBeCloseTo(state.teacher.x, 1);
      expect(bodyPos.z).toBeCloseTo(state.teacher.z, 1);
    } finally {
      state.physics.world.free();
    }
  });
});
