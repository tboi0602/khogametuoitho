import * as T from "three";
import { beforeAll, expect, it } from "vitest";
import { v3, qConj, rotate, sub } from "../../../../logic/math";
import { initPhysics, RAPIER, worldGroups } from "../../../../logic/physics";
import { ARM_SCALE, HAND_LOCAL, LEG_SCALE, PART_INDEX, PARTS } from "../../../../logic/ragdoll/anatomy";
import { handPoint } from "../../../../logic/ragdoll/arms";
import { placeRagdoll } from "../../../../logic/ragdoll/body";
import { acquire, held, spawnWeapon } from "../../../../logic/solo/handling";
import { soloRules } from "../../../../logic/solo/rules";
import { createRig } from "./skeleton";

beforeAll(() => initPhysics());

it.each([
  ["dagger", false],
  ["dagger", true],
  ["hammer", false],
  ["longsword", false],
] as const)("keeps the %s in reach through a running turn and rapid reversals (two hands %s)", (kind, both) => {
  const s = soloRules.create({
    matchId: "carry",
    settings: { mode: "solo", map: "sky-ruins", target: 3, maxHp: 500 },
    random: () => 0.1,
    players: [
      { id: "a", name: "An", seat: 0 },
      { id: "b", name: "Bình", seat: 1 },
    ],
  });
  const r = s.game,
    f = r.fighters[0],
    pilot = f.pilot;
  try {
    r.phase = "fight";
    r.racks = [];
    // A broad floor above the islands keeps this test independent of drop-offs.
    const floor = r.world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    r.world.createCollider(
      RAPIER.ColliderDesc.cuboid(40, 0.5, 40).setTranslation(0, 24.5, 0).setCollisionGroups(worldGroups),
      floor,
    );
    placeRagdoll(f.doll, v3(0, 25, 0), 0);
    pilot.facing = pilot.input.yaw = 0;
    const rig = createRig(),
      parts = PARTS.map(() => new T.Object3D());
    for (const side of ["L", "R"] as const) {
      rig.bones[PART_INDEX[`thigh${side}`]].scale.setScalar(LEG_SCALE);
      rig.bones[PART_INDEX[`lowerArm${side}`]].position.y *= ARM_SCALE;
    }
    let roll = 0,
      minSpacing = Infinity,
      behind = 0,
      gripError = 0;
    for (let t = 0; t < 420; t++) {
      if (t === 60) {
        const p = handPoint(f.doll, "L");
        p.z += 0.17;
        r.weapons.push(spawnWeapon(r.world, 1, kind, p));
        pilot.input.left = true;
        pilot.input.right = both;
        acquire(r, f, "L");
        if (both) acquire(r, f, "R");
      }
      if (t >= 90) {
        pilot.input.yaw += t < 210 ? 0.052 : t < 300 ? -0.084 : t % 30 === 0 ? (t % 60 === 0 ? 2.5 : -2.5) : 0;
        Object.assign(pilot.input, {
          mx: Math.sin(0.03 * t),
          mz: Math.cos(0.03 * t),
          pitch: 0.42 * Math.sin(0.05 * t),
        });
      }
      soloRules.step(s, 1 / 60, t);
      if (f.out) throw new Error("Fighter left the test platform");
      parts.forEach((part, j) => {
        part.position.copy(f.doll.bodies[j].translation());
        part.quaternion.copy(f.doll.bodies[j].rotation());
      });
      rig.pose(parts, 1 / 60, { left: held(r, f, "L")?.id, right: held(r, f, "R")?.id });
      if (t < 90) continue;
      const pelvis = rig.bones[PART_INDEX.pelvis];
      pelvis.updateMatrixWorld(true);
      const foot = (n: number) => pelvis.worldToLocal(rig.bones[n].localToWorld(new T.Vector3(0, -0.39, 0)));
      minSpacing = Math.min(minSpacing, foot(PART_INDEX.shinL).x - foot(PART_INDEX.shinR).x);
      for (const side of ["L", "R"] as const) {
        if (side === "R" && !both) continue;
        const forearm = rig.bones[PART_INDEX[`lowerArm${side}`]];
        roll = Math.max(roll, Math.abs(forearm.quaternion.y));
        const grip = handPoint(f.doll, side),
          chest = f.doll.part("chest");
        behind = Math.max(behind, -rotate(qConj(chest.rotation()), sub(grip, chest.translation())).z);
        // Compare the corrected wrist to the same two segments without the elbow correction.
        const upper = rig.bones[PART_INDEX[`upperArm${side}`]];
        const lowerLength = 0.15 * ARM_SCALE - HAND_LOCAL[1];
        const wrist = forearm.localToWorld(new T.Vector3(0, -lowerLength, 0));
        const expected = upper
          .getWorldPosition(new T.Vector3())
          .add(new T.Vector3(0, forearm.position.y, 0).applyQuaternion(parts[PART_INDEX[`upperArm${side}`]].quaternion))
          .add(new T.Vector3(0, -lowerLength, 0).applyQuaternion(parts[PART_INDEX[`lowerArm${side}`]].quaternion));
        gripError = Math.max(gripError, wrist.distanceTo(expected));
      }
    }
    expect(held(r, f, "L")?.kind).toBe(kind);
    if (both) expect(held(r, f, "R")?.kind).toBe(kind);
    expect(roll).toBeLessThan(1e-5);
    expect(gripError).toBeLessThan(1e-4);
    expect(behind).toBeLessThan(0.1);
    expect(minSpacing).toBeGreaterThan(0.18);
  } finally {
    r.world.free();
  }
});
