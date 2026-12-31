import { RAPIER, playerGroups, type Collider, type RigidBody, type World } from "../physics";
import { add, length, lookDirection, qConj, qIdentity, rotate, scale, sub, v3 } from "../math";
import { ARM_LENGTH, HAND_LOCAL, type Side } from "./anatomy";
import { handPoint, lowerArm } from "./arms";
import type { Ragdoll } from "./body";
import type { Pilot } from "./pilot";

const GRIP_RADIUS = 0.14;
const probe = (assisted: boolean, s: number) => new RAPIER.Ball((assisted ? 0.4 : GRIP_RADIUS) * s);

export type GripEvent = "grab" | "release" | null;

/**
 * Holding the button with the hand touching anything (level, prop, another doll) pins the hand there
 * with a ball joint; letting go removes it. Returns what changed this tick.
 */
export function updateGrip(world: World, doll: Ragdoll, pilot: Pilot, side: Side, assist?: Ragdoll): GripEvent {
  const held = side === "L" ? pilot.input.left : pilot.input.right;
  if (!held) pilot.blocked[side] = false;
  if (pilot.blocked[side]) return null;
  const grip = pilot.grips[side];
  if (grip && (!held || !world.bodies.contains(grip.body.handle))) {
    releaseGrip(world, pilot, side);
    return "release";
  }
  if (!held || grip || pilot.carrying?.[side]) return null;
  const hand = handPoint(doll, side);
  const reach = pilot.climb?.phase === "reach" ? pilot.climb : undefined;
  let found: Collider | null = null;
  let best = Infinity, tie = Infinity;
  const gaze = lookDirection(pilot.input.yaw, pilot.input.pitch);
  // Long arms sweep past the wall at hip height on the way up. When aiming
  // for a ledge, let the hand rise before latching onto a fixed surface.
  const s = doll.scale;
  const raising = pilot.grounded && gaze.y > 0 && hand.y < doll.part("chest").translation().y + ARM_LENGTH * s * gaze.y;
  world.intersectionsWithShape(hand, qIdentity(), probe(!!assist, s), (collider) => {
    const parent=collider.parent();
    if (assist && (!parent || !assist.bodies.includes(parent))) return true;
    if (parent?.isFixed() && (reach ? hand.y < reach.height - 0.09 : raising)) return true;
    const flags=parent?.userData as {handheld?:boolean;boundary?:boolean}|undefined;
    if(flags?.handheld || flags?.boundary)return true;
    if (!parent || ((parent.userData as {wing?:string}|undefined)?.wing && parent.collider(0).handle!==collider.handle)) return true;
    const point = collider.projectPoint(hand, false)?.point;
    if (!point) return true;
    // While crouching on the floor to reach ground loot, don't glue the hand to the floor tiles.
    if (pilot.input.crouch && pilot.grounded && parent.isFixed() && point.y < doll.part("pelvis").translation().y - 0.1)
      return true;
    const delta = sub(point, hand);
    const distance = length(delta);
    const score = distance - 0.25 * (delta.x * gaze.x + delta.y * gaze.y + delta.z * gaze.z);
    if (score > best || (score === best && collider.handle >= tie)) return true;
    if (distance > 0.001 && world.castRay(new RAPIER.Ray(hand, delta), 0.99, true,
      undefined, playerGroups(doll.seat), collider)) return true;
    best = score;
    tie = collider.handle;
    found = collider;
    return true;
  }, undefined, playerGroups(doll.seat));
  const collider = found as Collider | null;
  const target = collider?.parent();
  if (!target || !collider) return null;
  // The probe is deliberately generous. On moving targets close that gap
  // instead of pinning the hand in mid-air. Allow for the round end of the
  // forearm and the collision skin, especially for a sideways grip.
  let contact = hand;
  if (target.isDynamic()) {
    const point = collider.projectPoint(hand, false)?.point;
    if (point) {
      const delta = sub(point, hand);
      const distance = length(delta);
      if (distance > 0.001) {
        const normal = scale(delta, 1 / distance);
        const arm = doll.part(lowerArm(side));
        const tip = rotate(arm.rotation(), v3(0, -1, 0));
        const alignment = tip.x * normal.x + tip.y * normal.y + tip.z * normal.z;
        const shape = arm.collider(0);
        const clearance = shape.radius() + shape.contactSkin() - (-HAND_LOCAL[1] * s - shape.halfHeight()) * alignment;
        contact = add(hand, scale(normal, Math.max(0, distance - Math.max(0.025 * s, clearance))));
      }
    }
  }
  const anchor = rotate(qConj(target.rotation()), sub(contact, target.translation()));
  const joint = world.createImpulseJoint(RAPIER.JointData.spherical(scale(v3(...HAND_LOCAL), s), anchor), doll.part(lowerArm(side)), target, true);
  pilot.grips[side] = { joint, body: target, aboveHip: hand.y > doll.part("pelvis").translation().y };
  return "grab";
}

export function releaseGrip(world: World, pilot: Pilot, side: Side) {
  const grip = pilot.grips[side];
  if (!grip) return;
  if (world.impulseJoints.contains(grip.joint.handle)) world.removeImpulseJoint(grip.joint, true);
  pilot.grips[side] = null;
}

export function releaseAll(world: World, pilot: Pilot) {
  pilot.climb = undefined;
  releaseGrip(world, pilot, "L");
  releaseGrip(world, pilot, "R");
}

/** Remove only links touching bodies about to leave the simulation. */
export function detach(world: World, pilots: Pilot[], bodies: RigidBody[]) {
  for (const pilot of pilots) for (const side of ["L", "R"] as const) {
    const grip = pilot.grips[side];
    if (grip && bodies.some(body => body.handle === grip.body.handle)) {
      releaseGrip(world, pilot, side);
      pilot.blocked[side] = true;
    }
  }
}
