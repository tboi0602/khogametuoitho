import { RAPIER, playerGroups, type Collider, type World } from "../physics";
import { qConj, qIdentity, rotate, sub, v3 } from "../math";
import { HAND_LOCAL, type Side } from "./anatomy";
import { handPoint, lowerArm } from "./arms";
import type { Ragdoll } from "./body";
import type { Pilot } from "./pilot";

const GRIP_RADIUS = 0.14;
const probe = () => new RAPIER.Ball(GRIP_RADIUS);

export type GripEvent = "grab" | "release" | null;

/**
 * Holding the button with the hand touching anything (level, prop, another doll) pins the hand there
 * with a ball joint; letting go removes it. Returns what changed this tick.
 */
export function updateGrip(world: World, doll: Ragdoll, pilot: Pilot, side: Side): GripEvent {
  const held = side === "L" ? pilot.input.left : pilot.input.right;
  const grip = pilot.grips[side];
  if (grip && (!held || !world.bodies.contains(grip.body.handle))) {
    releaseGrip(world, pilot, side);
    return "release";
  }
  if (!held || grip) return null;
  const hand = handPoint(doll, side);
  let found: Collider | null = null;
  world.intersectionsWithShape(hand, qIdentity(), probe(), (collider) => {
    if (!collider.parent()) return true;
    found = collider;
    return false;
  }, undefined, playerGroups(doll.seat));
  const target = (found as Collider | null)?.parent();
  if (!target) return null;
  const anchor = rotate(qConj(target.rotation()), sub(hand, target.translation()));
  const joint = world.createImpulseJoint(RAPIER.JointData.spherical(v3(...HAND_LOCAL), anchor), doll.part(lowerArm(side)), target, true);
  pilot.grips[side] = { joint, body: target };
  return "grab";
}

export function releaseGrip(world: World, pilot: Pilot, side: Side) {
  const grip = pilot.grips[side];
  if (!grip) return;
  if (world.impulseJoints.contains(grip.joint.handle)) world.removeImpulseJoint(grip.joint, true);
  pilot.grips[side] = null;
}

export function releaseAll(world: World, pilot: Pilot) {
  releaseGrip(world, pilot, "L");
  releaseGrip(world, pilot, "R");
}
