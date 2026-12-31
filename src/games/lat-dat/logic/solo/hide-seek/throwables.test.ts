import { beforeAll, describe, expect, it } from "vitest";
import { defaultLook } from "../../look";
import { schoolSettings } from "../../mode";
import { initPhysics } from "../../physics";
import { STAND_HEIGHT } from "../../ragdoll/anatomy";
import { v3 } from "../../math";
import { fittings } from "../maps/school/fittings";
import { roomContents } from "../maps/school/interiors";
import { main, roomsOf, wings } from "../maps/school/plan";
import { structures } from "../maps/school/structures";
import { walkSpace } from "../maps/school/walk";
import { idle, SCHOOL_DOLL_SCALE } from "./movement";
import { schoolRules as rules, type Person } from "./rules";
import { schoolPropSpots } from "./throwables";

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

describe("classroom updates & scattered throwable stun props", () => {
  beforeAll(async () => {
    await initPhysics();
  });

  it("removes all cupboards from classrooms and names upstairs rooms Lớp A, B, C, D", () => {
    const upstairs = roomsOf(main).filter((r) => r.floor === 1);
    expect(upstairs.map((r) => r.name)).toEqual(["Lớp A", "Lớp B", "Lớp C", "Lớp D"]);

    const allClassrooms = wings.flatMap(roomsOf).filter((r) => r.purpose === "class");
    expect(allClassrooms.length).toBe(9); // 5 on Dãy trái + 4 upstairs on Dãy chính
    for (const room of allClassrooms) {
      const hasCupboard = roomContents(room).some((item) => item.kind === "cupboard");
      expect(hasCupboard, `${room.name} should not contain a cupboard`).toBe(false);
    }
  });

  it("scatters throwable objects across campus floors, lets players pick up, throw, stun targets & break carries", () => {
    const parts = structures();
    const props = fittings();
    const space = walkSpace(parts, props);

    const spots = schoolPropSpots();
    expect(spots.length).toBeGreaterThanOrEqual(28);
    // Every spawn spot must land cleanly on a valid walkable floor (ground or 2nd floor!)
    for (const spot of spots) {
      const floor = space.floorAt(spot.x, spot.z, spot.y);
      expect(floor, `spot ${spot.kind} at (${spot.x.toFixed(1)}, ${spot.y.toFixed(1)}, ${spot.z.toFixed(1)})`).not.toBeNull();
    }

    const players = [
      { id: "0", name: "Đi tìm", seat: 0 },
      { id: "1", name: "Trốn 1", seat: 1 },
      { id: "2", name: "Trốn 2", seat: 2 },
    ];
    const state = rules.create({
      settings: { ...schoolSettings(), space, parts, props },
      matchId: "throw-test",
      players,
      random: () => 0,
    });
    try {
      rules.apply(state, "0", { type: "ready", look: defaultLook(0) }, 0);
      rules.apply(state, "0", { type: "start", round: 0 }, 0);
      state.seconds = 0.01;
      rules.step(state, 1 / 60, 100);
      expect(state.phase).toBe("seek");
      expect(state.throwables.length).toBe(spots.length);

      const [seeker, hider1, hider2] = state.people;
      // Place Seeker carrying Hider 1 in open courtyard, and Hider 2 standing 4m away beside a soccer ball!
      teleportDoll(seeker, 0, 0, 4.0);
      teleportDoll(hider1, 0, 0, 5.1);
      teleportDoll(hider2, 0, 0, 0.2);

      expect(rules.apply(state, seeker.id, { type: "tag", round: 1, input: { ...idle, yaw: 0, pitch: 0 } }, 200)).toBe(true);
      expect(state.carry?.thiefId).toBe(hider1.id);
      for (let i = 0; i < 25; i++) rules.step(state, 1 / 60, 220 + i * 17);

      // Put the soccer ball right in front of Hider 2's hand and grab it by holding left mouse!
      const ball = state.throwables[0];
      const h2Chest = hider2.doll!.part("chest").translation();
      ball.body.setTranslation(v3(h2Chest.x + 0.15, h2Chest.y - 0.05, h2Chest.z + 0.45), true);
      ball.body.setLinvel(v3(), true);
      const grabInput = { ...idle, yaw: 0, pitch: 0, left: true };
      rules.apply(state, hider2.id, { type: "move", round: 1, input: grabInput }, 700);
      for (let i = 0; i < 12; i++) rules.step(state, 1 / 60, 710 + i * 17);

      expect(ball.owner).toBe(hider2.id);
      expect(rules.getPlayerView(state, hider2.id).holdingProp).toBe("Quả bóng");

      // Aim straight at the carrying Seeker and press F/throw!
      const sPos = seeker.doll!.part("chest").translation();
      const h2Pos = hider2.doll!.part("chest").translation();
      const aimYaw = Math.atan2(sPos.x - h2Pos.x, sPos.z - h2Pos.z);
      const throwInput = { ...idle, yaw: aimYaw, pitch: 0.02, left: true };
      expect(rules.apply(state, hider2.id, { type: "tag", round: 1, input: throwInput }, 950)).toBe(true);
      expect(ball.owner).toBe("");
      expect(ball.launched).toBe(true);

      // Step physics while the thrown ball flies into the Seeker -> stuns Seeker AND rescues carried Hider 1!
      for (let i = 0; i < 45; i++) rules.step(state, 1 / 60, 970 + i * 17);
      expect(state.propHitCount).toBeGreaterThanOrEqual(1);
      expect(seeker.stunnedUntil).toBeGreaterThan(state.elapsed);
      expect(state.carry).toBeNull();
      expect(rules.getPlayerView(state, seeker.id).stunned).toBe(true);
    } finally {
      state.physics.world.free();
    }
  });
});
