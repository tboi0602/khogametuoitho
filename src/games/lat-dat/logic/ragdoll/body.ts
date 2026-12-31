import type { RevoluteImpulseJoint } from "@dimforge/rapier3d-compat";
import { RAPIER, bodyGroups, npcBodyGroups, seatedBodyGroups, type RigidBody, type World } from "../physics";
import { add, qYaw, rotate, scale as scaleVec, v3, type V3 } from "../math";
import { JOINTS, PARTS, PART_INDEX, type PartName, type Shape } from "./anatomy";

export type Ragdoll = {
  seat: number;
  bodies: RigidBody[];
  lightweight?: boolean;
  /** Uniform physical & visual scale (1.0 in standard arenas, 0.76 in human-scale THCS Nguyễn Thái Bình). */
  scale: number;
  part(name: PartName): RigidBody;
};

function colliderFor(shape: Shape, s: number) {
  return shape.kind === "ball"
    ? RAPIER.ColliderDesc.ball(shape.radius * s)
    : RAPIER.ColliderDesc.capsule(shape.half * s, shape.radius * s);
}

/**
 * Knees and elbows are hinges about the doll's side-to-side axis, bending one way only
 * (radians, child relative to parent). Shoulders, hips and neck stay ball joints.
 */
const HINGES: Partial<Record<PartName, [number, number]>> = {
  shinL: [0, 2.4], shinR: [0, 2.4],
  // Elbows keep a little give past straight, which hauling up over a ledge relies on.
  // Leave space for the two capsules when the hand pulls against a ledge.
  lowerArmL: [-2.1, 0.5], lowerArmR: [-2.1, 0.5],
};

const local = (at: readonly number[], origin: readonly number[], s: number) =>
  v3((at[0] - origin[0]) * s, (at[1] - origin[1]) * s, (at[2] - origin[2]) * s);

/** Builds the 11-body doll standing on `feet`, facing `yaw`. */
export function createRagdoll(
  world: World,
  seat: number,
  feet: V3,
  yaw: number,
  userData: unknown,
  opts?: { lightweight?: boolean; scale?: number },
): Ragdoll {
  const turn = qYaw(yaw);
  const lightweight = !!opts?.lightweight;
  const s = opts?.scale ?? 1;
  const bodies = PARTS.map((spec) => {
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(...vec(add(feet, rotate(turn, scaleVec(v3(...spec.at), s)))))
        .setRotation(turn)
        .setLinearDamping(0.05)
        .setAngularDamping(spec.name === "pelvis" || spec.name === "chest" ? 2 : 0.8)
        .setCcdEnabled(!lightweight)
        .setAdditionalSolverIterations(lightweight ? 1 : 2)
        .setUserData(userData as never),
    );
    const leg = spec.name.startsWith("thigh") || spec.name.startsWith("shin");
    world.createCollider(
      colliderFor(spec.shape, s)
        .setMass(spec.mass)
        .setContactSkin((spec.name.startsWith("lowerArm") ? 0.024 : spec.name.startsWith("upperArm") ? 0.006 : 0) * s)
        .setFriction(leg ? 0.25 : spec.name.startsWith("lowerArm") ? 1.2 : 0.6)
        .setRestitution(0)
        .setCollisionGroups(lightweight ? npcBodyGroups : bodyGroups(seat)),
      body,
    );
    return body;
  });
  for (const [child, parent, pivot] of JOINTS) {
    const c = PARTS[PART_INDEX[child]];
    const p = PARTS[PART_INDEX[parent]];
    const hinge = HINGES[child];
    const data = hinge
      ? RAPIER.JointData.revolute(local(pivot, p.at, s), local(pivot, c.at, s), v3(1, 0, 0))
      : RAPIER.JointData.spherical(local(pivot, p.at, s), local(pivot, c.at, s));
    const joint = world.createImpulseJoint(data, bodies[PART_INDEX[parent]], bodies[PART_INDEX[child]], true);
    // Shoulder pivots are outside the rib cage. Keep that contact so the
    // elbow cannot fold through the chest. Other adjacent shapes overlap by design.
    if (!child.startsWith("upperArm")) joint.setContactsEnabled(false);
    if (hinge) (joint as RevoluteImpulseJoint).setLimits(hinge[0], hinge[1]);
  }
  return { seat, bodies, lightweight, scale: s, part: (name) => bodies[PART_INDEX[name]] };
}

/** Teleports the doll back to a standing pose (respawn). Grab joints must be released first. */
export function placeRagdoll(doll: Ragdoll, feet: V3, yaw: number) {
  const turn = qYaw(yaw);
  const s = doll.scale;
  PARTS.forEach((spec, i) => {
    const body = doll.bodies[i];
    body.setTranslation(add(feet, rotate(turn, scaleVec(v3(...spec.at), s))), true);
    body.setRotation(turn, true);
    body.setLinvel(v3(), true);
    body.setAngvel(v3(), true);
  });
}

export function removeRagdoll(world: World, doll: Ragdoll) {
  for (const body of doll.bodies) world.removeRigidBody(body);
}

/**
 * Toggles furniture pass-through (`~PROP_BIT`) on a doll's colliders while actively sitting down,
 * seated, or standing back up — preventing snagging on narrow table/chair gaps while keeping
 * floors, walls, stairs, and other players 100% solid.
 */
export function setSeatPassThrough(doll: Ragdoll, active: boolean) {
  const mask = active
    ? seatedBodyGroups(doll.seat)
    : doll.lightweight
      ? npcBodyGroups
      : bodyGroups(doll.seat);
  const first = doll.bodies[0];
  if (first && first.numColliders() > 0 && first.collider(0).collisionGroups() === mask) return;
  for (const body of doll.bodies) {
    for (let i = 0; i < body.numColliders(); i++) {
      body.collider(i).setCollisionGroups(mask);
    }
  }
}

function vec(p: V3): [number, number, number] {
  return [p.x, p.y, p.z];
}
