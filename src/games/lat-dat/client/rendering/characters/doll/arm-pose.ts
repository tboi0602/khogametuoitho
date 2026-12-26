import * as T from "three";
import { HAND_LOCAL, JOINTS, PART_INDEX, PARTS, SIDE, type Side } from "../../../../logic/ragdoll/anatomy";

const pivot = (name: "upperArmL" | "lowerArmL") => JOINTS.find(([child]) => child === name)![2][1];
const upperLength = pivot("upperArmL") - pivot("lowerArmL");
const lowerLength = pivot("lowerArmL") - PARTS[PART_INDEX.lowerArmL].at[1] - HAND_LOCAL[1];

export type HeldItems = { left?: number; right?: number; stunned?: boolean };

/** Resolve the bend in chest space. A rolling collider can put the elbow above
 * the wrist, even when the hand and shoulder have barely moved. The elbow
 * can move on a circle around the reach axis without shifting either end. */
export function armPose() {
  const up = new T.Vector3(0, 1, 0);
  const a = new T.Vector3(),
    b = new T.Vector3(),
    reach = new T.Vector3(),
    pole = new T.Vector3();
  const inverse = new T.Quaternion(),
    shortest = new T.Quaternion(),
    transport = new T.Quaternion();
  const previous = new T.Vector3();

  function bend(side: Side) {
    reach.copy(a).multiplyScalar(-upperLength).addScaledVector(b, -lowerLength);
    const distance = reach.length();
    if (distance < 1e-5) return;
    reach.multiplyScalar(1 / distance);
    // The elbow points down and away from the ribs. The outward bias also
    // disambiguates a vertical reach. Preserve the original lengths and reach.
    pole.set(0.56 * SIDE[side], -Math.abs(reach.z), reach.y);
    pole.addScaledVector(reach, -pole.dot(reach));
    if (pole.lengthSq() < 1e-6) return;
    const projection = T.MathUtils.clamp(a.dot(reach), -1, 1);
    a.copy(reach)
      .multiplyScalar(projection)
      .addScaledVector(pole.normalize(), -Math.sqrt(1 - projection * projection));
    b.copy(reach).multiplyScalar(-distance).addScaledVector(a, -upperLength).normalize();
  }

  return (
    side: Side,
    upper: T.Quaternion,
    lower: T.Quaternion,
    chest: T.Quaternion,
    targets: readonly T.Object3D[],
    held: boolean,
    dt: number,
  ) => {
    inverse.copy(chest).invert();
    a.copy(up).applyQuaternion(targets[PART_INDEX[`upperArm${side}`]].quaternion).applyQuaternion(inverse).normalize();
    b.copy(up).applyQuaternion(targets[PART_INDEX[`lowerArm${side}`]].quaternion).applyQuaternion(inverse).normalize();
    if (held) bend(side);

    // Parallel transport the shoulder through a vertical reach. Relax only
    // its roll. The forearm follows a single swing, never an independent roll.
    shortest.setFromUnitVectors(up, a);
    previous.copy(up).applyQuaternion(upper);
    transport.setFromUnitVectors(previous, a);
    upper.premultiply(transport).normalize();
    const ease = T.MathUtils.smoothstep(a.y, -0.98, -0.72);
    upper.rotateTowards(shortest, Math.min(dt, 0.05) * 8 * ease);
    b.applyQuaternion(inverse.copy(upper).invert());
    lower.setFromUnitVectors(up, b);
  };
}
