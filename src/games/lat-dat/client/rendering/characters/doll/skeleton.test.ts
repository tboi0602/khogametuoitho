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
  const before = rig.bones.map((b) => b.quaternion.clone());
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

it("turns with the pelvis but limits a neck and torso spin across the quaternion seam", () => {
  const rig = createRig();
  const targets = PARTS.map(() => new T.Object3D());
  const rest = new T.Quaternion();
  const { pelvis, chest, head } = PART_INDEX;
  for (let frame = 0; frame < 90; frame++) {
    const yaw = frame * 0.11;
    targets[pelvis].rotation.y = yaw;
    targets[chest].rotation.y = yaw + (frame < 45 ? 3.1 : -3.1);
    targets[head].rotation.y = yaw + (frame < 45 ? 2.5 : -2.5);
    const last = rig.bones[head].quaternion.clone();
    rig.pose(targets, 1 / 60);
    expect(rig.bones[pelvis].quaternion.angleTo(targets[pelvis].quaternion)).toBeLessThan(1e-5);
    expect(rig.bones[chest].quaternion.angleTo(rest)).toBeLessThanOrEqual(0.481);
    expect(rig.bones[head].quaternion.angleTo(rest)).toBeLessThanOrEqual(1.101);
    if (frame) expect(rig.bones[head].quaternion.angleTo(last)).toBeLessThan(0.27);
  }
});

it("keeps a bent knee pointing forward through thigh roll and an upside-down kick", () => {
  const rig = createRig(),
    targets = PARTS.map(() => new T.Object3D());
  const { thighL, shinL } = PART_INDEX;
  const bend = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), 0.9);
  for (const pitch of [0, 3.13, -3.13, 0]) {
    targets[thighL].rotation.set(pitch, Math.PI, 0);
    targets[shinL].quaternion.copy(targets[thighL].quaternion).multiply(bend);
    const last = rig.bones[thighL].quaternion.clone();
    rig.pose(targets, 1 / 60);
    expect(rig.bones[shinL].quaternion.angleTo(bend)).toBeLessThan(1e-5);
    expect(rig.bones[thighL].quaternion.angleTo(last)).toBeLessThan(0.41);
  }
});
