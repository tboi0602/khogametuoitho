import { clampLength, qConj, qMul, rotate, rotationBetween, scale, sub, v3, wrapAngle } from "../math";
import type { Ragdoll } from "./body";
import type { PartName } from "./anatomy";

const maxFreeSpin = 16; // rad/s
const limits: [PartName, PartName, number][] = [
  ["upperArmL", "chest", 78],
  ["upperArmR", "chest", 78],
  ["thighL", "pelvis", 48],
  ["thighR", "pelvis", 48],
];

// A soft stop resists folding sideways and twisting even when the balance
// muscles switch off during a fall. Allow a deeper forward bend for mantling.
function jointStop(angle: number, speed: number, limit: number) {
  const excess = Math.abs(angle) - limit;
  if (excess <= 0) return 0;
  const outward = Math.sign(angle) * speed;
  return -Math.sign(angle) * Math.max(0, 360 * excess + 24 * outward);
}

const spine = { back: 0.65, front: 1.8, turn: 0.38, lean: 0.46, maxTorque: 180, strength: 1 };
const neck = { back: 0.95, front: 0.95, turn: 1.05, lean: 0.45, maxTorque: 145, strength: 0.52 };

function supportJoint(doll: Ragdoll, parent: PartName, part: PartName, stop: typeof spine, dt: number) {
  const anchor = doll.part(parent),
    child = doll.part(part);
  const base = anchor.rotation(),
    inverse = qConj(base);
  const angle = rotate(inverse, rotationBetween(base, child.rotation()));
  const spin = rotate(inverse, sub(child.angvel(), anchor.angvel()));
  const torque = v3(
    jointStop(angle.x, spin.x, angle.x > 0 ? stop.front : stop.back),
    jointStop(angle.y, spin.y, stop.turn),
    jointStop(angle.z, spin.z, stop.lean),
  );
  if (!torque.x && !torque.y && !torque.z) return;
  const impulse = rotate(base, scale(clampLength(torque, stop.maxTorque), dt * stop.strength));
  child.applyTorqueImpulse(impulse, true);
  anchor.applyTorqueImpulse(scale(impulse, -1), true);
}

/** Resist roll around the limb itself, leaving the hand free to swing and reach overhead. */
export function dampTwist(doll: Ragdoll, dt: number) {
  supportJoint(doll, "pelvis", "chest", spine, dt);
  supportJoint(doll, "chest", "head", neck, dt);
  for (const [part, parent, degrees] of limits) {
    const a = doll.part(part),
      b = doll.part(parent);
    const rot = a.rotation();
    const q = qMul(qConj(b.rotation()), rot);
    const axis = rotate(rot, v3(0, 1, 0));
    const spin = sub(a.angvel(), b.angvel());
    const speed = spin.x * axis.x + spin.y * axis.y + spin.z * axis.z;
    // Twist is ambiguous near a straight overhead reach. Fade out the
    // positional spring there, but still brake rapid spinning on impact.
    const confidence = Math.min(1, Math.hypot(q.y, q.w) / 0.28);
    const angle = wrapAngle(2 * Math.atan2(q.y, q.w));
    const outside = Math.max(0, Math.abs(angle) - (degrees * Math.PI) / 180);
    if (!outside && Math.abs(speed) < maxFreeSpin) continue;
    const error = confidence * Math.sign(angle) * outside;
    const brake = outside ? speed : speed - Math.sign(speed) * maxFreeSpin;
    const torque = Math.max(-7, Math.min(7, -error * 9 - brake * 0.32));
    const impulse = scale(axis, torque * dt);
    a.applyTorqueImpulse(impulse, true);
    b.applyTorqueImpulse(scale(impulse, -1), true);
  }
}
