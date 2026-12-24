import type { RigidBody } from "../physics";
import { clampLength, rotationBetween, scale, sub, v3, type Q } from "../math";

export type Gains = { stiffness: number; damping: number; maxTorque: number };

function inertia(body: RigidBody) {
  const i = body.principalInertia();
  return (i.x + i.y + i.z) / 3;
}

/**
 * PD "muscle" pulling a body toward a world orientation. When a parent is given, the reaction torque
 * goes to the parent, so limbs push against the torso instead of spinning the doll from nowhere.
 * maxTorque caps the effort, letting hits and falls overpower the balance.
 */
export function driveOrientation(body: RigidBody, target: Q, gains: Gains, dt: number, parent?: RigidBody) {
  const error = rotationBetween(body.rotation(), target);
  const spin = parent ? sub(body.angvel(), parent.angvel()) : body.angvel();
  const torque = clampLength(scale(sub(scale(error, gains.stiffness), scale(spin, gains.damping)), inertia(body)), gains.maxTorque);
  const impulse = scale(torque, dt);
  body.applyTorqueImpulse(impulse, true);
  if (parent) parent.applyTorqueImpulse(scale(impulse, -1), true);
}

export const zero = v3();
