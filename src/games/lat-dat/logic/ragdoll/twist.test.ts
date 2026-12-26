import { beforeAll, expect, it } from "vitest";
import { initPhysics, RAPIER } from "../physics";
import { qMul, qPitch, qYaw, v3 } from "../math";
import { createRagdoll } from "./body";
import { dampTwist } from "./twist";

beforeAll(() => initPhysics());

it.each(["upperArmL", "thighR"] as const)("brakes roll along a horizontal %s without pushing it off target", (part) => {
  const world = new RAPIER.World(v3());
  try {
    const doll = createRagdoll(world, 0, v3(), 0, null);
    const limb = doll.part(part);
    limb.setRotation(qMul(qPitch(Math.PI / 2), qYaw(2)), true);
    limb.setAngvel(v3(0, 0, 20), true);
    dampTwist(doll, 1 / 60);
    const speed = limb.angvel();
    expect(speed.z).toBeLessThan(20);
    expect(speed.z).toBeGreaterThan(0);
    expect(Math.abs(speed.y)).toBeLessThan(1e-4);
    expect(Math.abs(speed.x)).toBeLessThan(1e-4);
  } finally {
    world.free();
  }
});

it("does not fight an overhead grip when the arm has no axial spin", () => {
  const world = new RAPIER.World(v3());
  try {
    const doll = createRagdoll(world, 0, v3(), 0, null);
    const arm = doll.part("upperArmR");
    arm.setRotation(qMul(qPitch(Math.PI), qYaw(2)), true);
    dampTwist(doll, 1 / 60);
    expect(Math.abs(arm.angvel().y)).toBeLessThan(1e-4);
  } finally {
    world.free();
  }
});
