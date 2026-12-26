import type { RigidBody } from "../physics";
import { clampLength, qConj, qMul, rotate, rotationBetween, scale, sub, v3, type Q } from "../math";

export type Gains = { stiffness: number; damping: number; maxTorque: number };

/**
 * PD "muscle" pulling a body toward a world orientation. When a parent is given, the reaction torque
 * goes to the parent, so limbs push against the torso instead of spinning the doll from nowhere.
 * Multiplies each axis by its own principal inertia so slender weapons (longsword, spear, stick)
 * never overshoot or jitter about their thin roll axis.
 */
export function driveOrientation(body: RigidBody, target: Q, gains: Gains, dt: number, parent?: RigidBody, perAxis = false) {
  const error = rotationBetween(body.rotation(), target);
  const spin = parent ? sub(body.angvel(), parent.angvel()) : body.angvel();
  const pi = body.principalInertia();
  let worldTorque;
  if (perAxis) {
    // Slender handheld weapons (longsword, spear, stick, etc.): apply torque per principal axis
    // and cap per-step damping so thin roll axes never oscillate or jitter.
    const damping = dt > 0 ? Math.min(gains.damping, 0.85 / dt) : gains.damping;
    const accel = sub(scale(error, gains.stiffness), scale(spin, damping));
    const frame = qMul(body.rotation(), body.principalInertiaLocalFrame());
    const local = rotate(qConj(frame), accel);
    worldTorque = rotate(frame, v3(local.x * pi.x, local.y * pi.y, local.z * pi.z));
  } else {
    const avg = (pi.x + pi.y + pi.z) / 3;
    worldTorque = scale(sub(scale(error, gains.stiffness), scale(spin, gains.damping)), avg);
  }
  const torque = clampLength(worldTorque, gains.maxTorque);
  const impulse = scale(torque, dt);
  body.applyTorqueImpulse(impulse, true);
  if (parent) parent.applyTorqueImpulse(scale(impulse, -1), true);
}

export const zero = v3();
