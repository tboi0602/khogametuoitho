import { clampLength, qConj, qMul, rotate, rotationBetween, scale, sub, v3, wrapAngle } from "../math";
import type { Ragdoll } from "./body";
import type { PartName } from "./anatomy";

const limits: [PartName, PartName, number][] = [
  ["head", "chest", 65],
  ["upperArmL", "chest", 85],
  ["upperArmR", "chest", 85],
  ["thighL", "pelvis", 55],
  ["thighR", "pelvis", 55],
];

// A soft stop resists folding sideways and twisting even when the balance
// muscles switch off during a fall. Allow a deeper forward bend for mantling.
function waistStop(angle: number, speed: number, limit: number) {
  const excess = Math.abs(angle) - limit;
  if (excess <= 0) return 0;
  const outward = Math.sign(angle) * speed;
  return -Math.sign(angle) * Math.max(0, 360 * excess + 24 * outward);
}

function supportSpine(doll: Ragdoll, dt: number) {
  const pelvis = doll.part("pelvis"), chest = doll.part("chest");
  const base = pelvis.rotation(), inverse = qConj(base);
  const angle = rotate(inverse, rotationBetween(base, chest.rotation()));
  const spin = rotate(inverse, sub(chest.angvel(), pelvis.angvel()));
  const torque = v3(
    waistStop(angle.x, spin.x, angle.x > 0 ? 1.8 : 0.65),
    waistStop(angle.y, spin.y, 0.38),
    waistStop(angle.z, spin.z, 0.46),
  );
  if (!torque.x && !torque.y && !torque.z) return;
  const impulse = rotate(base, scale(clampLength(torque, 180), dt));
  chest.applyTorqueImpulse(impulse, true);
  pelvis.applyTorqueImpulse(scale(impulse, -1), true);
}

/** Swing-twist decomposition around local Y. Do not restrict overhead reach. */
export function dampTwist(doll: Ragdoll, dt: number) {
  supportSpine(doll, dt);
  for (const [part, parent, degrees] of limits) {
    const a = doll.part(part),
      b = doll.part(parent);
    const rot = b.rotation();
    const q = qMul(qConj(rot), a.rotation());
    if (Math.hypot(q.y, q.w) < 0.15) continue;
    const twist = wrapAngle(2 * Math.atan2(q.y, q.w));
    const beyond = Math.abs(twist) - (degrees * Math.PI) / 180;
    if (beyond <= 0) continue;
    const impulse = scale(rotate(rot, v3(0, 1, 0)), -Math.sign(twist) * Math.min(5, beyond * 8) * dt);
    a.applyTorqueImpulse(impulse, true);
    b.applyTorqueImpulse(scale(impulse, -1), true);
  }
}
