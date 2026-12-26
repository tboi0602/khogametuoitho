import * as T from "three";

// Local rotation vectors avoid an Euler-axis flip during a tumble.
// The pelvis is free to turn through a full circle with the whole doll.
const trunk = {
  chest: [-0.72, 1.8, 0.48, 0.5],
  head: [-0.78, 0.78, 1.1, 0.46],
} as const;

export function poseLimits() {
  const axis = new T.Vector3(),
    desired = new T.Quaternion();
  const hip = new T.Euler();
  function apply(local: T.Quaternion, dt: number, speed: number) {
    if (dt > 0) local.rotateTowards(desired, Math.min(dt, 0.05) * speed);
    else local.copy(desired);
  }
  function trunkRotation(part: "chest" | "head", local: T.Quaternion, relative: T.Quaternion, dt: number) {
    const [back, front, turn, lean] = trunk[part];
    const s = Math.hypot(relative.x, relative.y, relative.z);
    if (s < 1e-7) {
      desired.identity();
      apply(local, dt, 16);
      return;
    }
    const angle = 2 * Math.atan2(s, Math.abs(relative.w)) * (relative.w < 0 ? -1 : 1);
    axis.set(relative.x, relative.y, relative.z).multiplyScalar(angle / s);
    const pitch = T.MathUtils.clamp(axis.x, back, front),
      yaw = T.MathUtils.clamp(axis.y, -turn, turn),
      roll = T.MathUtils.clamp(axis.z, -lean, lean);
    axis.set(pitch, yaw, roll);
    const size = axis.length();
    desired.setFromAxisAngle(axis.normalize(), size);
    // A bad sample near the quaternion seam must not make the head snap from one side to the other.
    apply(local, dt, 16);
  }

  // The thigh follows the pelvis, without accumulating roll. Limit the speed
  // at which a kick can switch sides across the +/- pi pitch boundary.
  function hipRotation(left: boolean, local: T.Quaternion, direction: T.Vector3, dt: number) {
    const sign = left ? 1 : -1;
    const spread = T.MathUtils.clamp(-sign * direction.x, -0.07, 0.8);
    const pitch = T.MathUtils.clamp(Math.atan2(direction.z, direction.y), -1.85, 1.1);
    // Keep the knee hinge parallel to the pelvis through a high step.
    // A shortest arc at a wide hip angle can aim a foot across the other leg.
    desired.setFromEuler(hip.set(pitch, 0, sign * Math.asin(spread), "XYZ"));
    apply(local, dt, 24);
  }

  // Measure the bend between the physical segments. Use the corrected
  // thigh's hinge plane so a rolled collider can't turn the foot backwards.
  function kneeRotation(local: T.Quaternion, direction: T.Vector3, dt: number) {
    const flex = Math.min(2.4, Math.acos(T.MathUtils.clamp(direction.y, -1, 1)));
    desired.setFromAxisAngle(axis.set(1, 0, 0), flex);
    apply(local, dt, 24);
  }
  return { trunkRotation, hipRotation, kneeRotation };
}
