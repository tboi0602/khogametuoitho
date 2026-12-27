import type { RevoluteImpulseJoint } from "@dimforge/rapier3d-compat";
import { RAPIER, bodyGroups, npcBodyGroups, type RigidBody, type World } from "../physics";
import { add, qYaw, rotate, v3, type V3 } from "../math";
import { JOINTS, PARTS, PART_INDEX, type PartName, type Shape } from "./anatomy";

export type Ragdoll = {
  seat: number;
  bodies: RigidBody[];
  lightweight?: boolean;
  part(name: PartName): RigidBody;
};

function colliderFor(shape: Shape) {
  return shape.kind === "ball" ? RAPIER.ColliderDesc.ball(shape.radius) : RAPIER.ColliderDesc.capsule(shape.half, shape.radius);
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

const local = (at: readonly number[], origin: readonly number[]) => v3(at[0] - origin[0], at[1] - origin[1], at[2] - origin[2]);

/** Builds the 11-body doll standing on `feet`, facing `yaw`. */
export function createRagdoll(
  world: World,
  seat: number,
  feet: V3,
  yaw: number,
  userData: unknown,
  opts?: { lightweight?: boolean },
): Ragdoll {
  const turn = qYaw(yaw);
  const lightweight = !!opts?.lightweight;
  const bodies = PARTS.map((spec) => {
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(...vec(add(feet, rotate(turn, v3(...spec.at)))))
        .setRotation(turn)
        .setLinearDamping(0.05)
        .setAngularDamping(spec.name === "pelvis" || spec.name === "chest" ? 2 : 0.8)
        .setCcdEnabled(!lightweight)
        .setAdditionalSolverIterations(lightweight ? 1 : 2)
        .setUserData(userData as never),
    );
    const leg = spec.name.startsWith("thigh") || spec.name.startsWith("shin");
    world.createCollider(
      colliderFor(spec.shape)
        .setMass(spec.mass)
        .setContactSkin(spec.name.startsWith("lowerArm") ? 0.024 : spec.name.startsWith("upperArm") ? 0.006 : 0)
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
      ? RAPIER.JointData.revolute(local(pivot, p.at), local(pivot, c.at), v3(1, 0, 0))
      : RAPIER.JointData.spherical(local(pivot, p.at), local(pivot, c.at));
    const joint = world.createImpulseJoint(data, bodies[PART_INDEX[parent]], bodies[PART_INDEX[child]], true);
    // Shoulder pivots are outside the rib cage. Keep that contact so the
    // elbow cannot fold through the chest. Other adjacent shapes overlap by design.
    if (!child.startsWith("upperArm")) joint.setContactsEnabled(false);
    if (hinge) (joint as RevoluteImpulseJoint).setLimits(hinge[0], hinge[1]);
  }
  return { seat, bodies, lightweight, part: (name) => bodies[PART_INDEX[name]] };
}

/** Teleports the doll back to a standing pose (respawn). Grab joints must be released first. */
export function placeRagdoll(doll: Ragdoll, feet: V3, yaw: number) {
  const turn = qYaw(yaw);
  PARTS.forEach((spec, i) => {
    const body = doll.bodies[i];
    body.setTranslation(add(feet, rotate(turn, v3(...spec.at))), true);
    body.setRotation(turn, true);
    body.setLinvel(v3(), true);
    body.setAngvel(v3(), true);
  });
}

export function removeRagdoll(world: World, doll: Ragdoll) {
  for (const body of doll.bodies) world.removeRigidBody(body);
}

function vec(p: V3): [number, number, number] {
  return [p.x, p.y, p.z];
}
