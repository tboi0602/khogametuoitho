import * as T from "three";
import { expect, it } from "vitest";
import { PART_INDEX, PARTS } from "../../../../logic/ragdoll/anatomy";
import { createRig } from "./skeleton";

it("keeps axial spins out of the skin while preserving the elbow, knee and grip directions", () => {
  const rig = createRig();
  const targets = PARTS.map(() => new T.Object3D());
  const up = new T.Vector3(0, 1, 0);
  for (const i of [PART_INDEX.upperArmL, PART_INDEX.thighR]) {
    targets[i].rotation.x = -1.2;
    targets[i + 1].rotation.x = -0.35;
  }
  rig.pose(targets, 1 / 60);
  const before = rig.bones.map(b => b.quaternion.clone());
  for (const i of [PART_INDEX.upperArmL, PART_INDEX.lowerArmL, PART_INDEX.thighR, PART_INDEX.shinR]) {
    targets[i].rotateY(Math.PI);
  }
  rig.pose(targets, 1 / 60);
  for (const [i, bone] of rig.bones.entries()) {
    expect(bone.quaternion.angleTo(before[i])).toBeLessThan(1e-5);
    const actual = up.clone().applyQuaternion(bone.getWorldQuaternion(new T.Quaternion()));
    expect(actual.distanceTo(up.clone().applyQuaternion(targets[i].quaternion))).toBeLessThan(1e-5);
  }
});

it("crosses straight overhead without flipping the sleeve", () => {
  const rig = createRig();
  const targets = PARTS.map(() => new T.Object3D());
  const arm = PART_INDEX.upperArmR;
  const previous = new T.Quaternion();
  for (let degree = 0; degree <= 210; degree++) {
    targets[arm].rotation.x = -T.MathUtils.degToRad(degree);
    rig.pose(targets, 1 / 60);
    expect(rig.bones[arm].quaternion.angleTo(previous)).toBeLessThan(0.16);
    previous.copy(rig.bones[arm].quaternion);
  }
});
