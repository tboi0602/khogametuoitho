import type { ImpulseJoint } from "@dimforge/rapier3d-compat";
import { add, clampLength, length, qConj, rotate, scale, sub, v3 } from "../../math";
import { RAPIER, type World } from "../../physics";
import { HAND_LOCAL, type Side } from "../../ragdoll/anatomy";
import { handPoint, lowerArm } from "../../ragdoll/arms";
import type { Ragdoll } from "../../ragdoll/body";

export const SCOOP_DURATION = 0.36;
export type CarryGrip = { side: Side; joint: ImpulseJoint; locked: boolean };
export type ActiveCarry = {
  officerId: string;
  thiefId: string;
  startedAt: number;
  grips: CarryGrip[];
};

export function seated(carry: ActiveCarry) {
  return carry.grips.length === 2 && carry.grips.every(g => g.locked);
}

// Local +Z faces the palms. The shirt sits at about 0.21 m, inside the
// 0.25/0.29 m torso colliders. Seat the mitten just inside the fabric.
export function palmSeat(side: Side) {
  return side === "L" ? v3(0, 0.08, 0.18) : v3(0, -0.045, 0.17);
}

/** Pull the hands in gradually. A joint created at full reach in a single tick
 * would impart a large velocity to both characters. Once seated, each contact
 * stays fixed in the captive's local frame until the officer lets go. */
export function supportCaptive(world: World, carry: ActiveCarry, officer: Ragdoll, thief: Ragdoll, dt: number) {
  const os = officer.scale;
  const ts = thief.scale;
  for (const side of ["L", "R"] as const) {
    let grip = carry.grips.find(g => g.side === side);
    if (grip?.locked) continue;
    const torso = thief.part(side === "L" ? "chest" : "pelvis");
    const local = rotate(qConj(torso.rotation()), sub(handPoint(officer, side), torso.translation()));
    const seat = scale(palmSeat(side), ts);
    const gap = sub(seat, local);
    if (!grip && length(gap) > 0.48 * os) continue;
    const next = add(local, clampLength(gap, 4 * dt));
    if (!grip) {
      const joint = world.createImpulseJoint(
        RAPIER.JointData.spherical(scale(v3(...HAND_LOCAL), os), next), officer.part(lowerArm(side)), torso, true,
      );
      // The joint supplies contact for this pair. A second contact constraint
      // against the larger body collider would push the palm out of the shirt.
      // Both bodies still collide with every other body and the environment.
      joint.setContactsEnabled(false);
      grip = { joint, side, locked: false };
      carry.grips.push(grip);
    } else grip.joint.setAnchor2(next);
    grip.locked = length(gap) <= 4 * dt;
  }
}

export function detachCaptive(world: World, carry: ActiveCarry) {
  for (const { joint } of carry.grips) {
    if (world.impulseJoints.contains(joint.handle)) world.removeImpulseJoint(joint, true);
  }
  carry.grips.length = 0;
}
