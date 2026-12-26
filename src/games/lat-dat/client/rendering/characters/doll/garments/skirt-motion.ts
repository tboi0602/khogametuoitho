import * as T from "three";
import { PART_INDEX, type Side } from "../../../../../logic/ragdoll/anatomy";
import type { Section } from "./fabric";

/** Follow each thigh in the pelvis frame. The fringe and patch travel with
 * the same panel, while the waistband stays pinned above the hip joint. */
export function skirtMotion(suit: T.SkinnedMesh, { start, end }: Section) {
  const pos = suit.geometry.getAttribute("position") as T.BufferAttribute;
  const rest = pos.array.slice(start * 3, end * 3);
  const smooth = T.MathUtils.smoothstep;
  const weights = new Float32Array(end - start);
  for (let i = start; i < end; i++) weights[i - start] = 1 - smooth(pos.getY(i), 0.68, 0.978);

  function panel(side: Side, sign: number) {
    const thigh = suit.skeleton.bones[PART_INDEX[`thigh${side}`]];
    const axis = new T.Vector3(), prev = new T.Vector3(0, -1, 0);
    return () => {
      axis.set(0, -1, 0).applyQuaternion(thigh.quaternion);
      if (prev.distanceToSquared(axis) < 1e-6) return false;
      prev.copy(axis);
      const lift = smooth(axis.y, -0.98, 0);
      const spread = 0.185 * Math.max(0, axis.x * sign);
      const travel = 0.205 * axis.z;
      for (let i = start; i < end; i++) {
        const k = (i - start) * 3, x = rest[k], y = rest[k + 1], z = rest[k + 2];
        if (x * sign < 0 || (x === 0 && sign < 0)) continue;
        const weight = weights[i - start] * smooth(Math.abs(x), 0, 0.135);
        const reach = smooth(z * Math.sign(travel), -0.05, 0.145);
        pos.setXYZ(i, x + weight * sign * (spread + 0.046 * lift),
          y + weight * lift * (0.05 + 0.106 * reach), z + weight * travel * reach);
      }
      return true;
    };
  }
  const left = panel("L", 1), right = panel("R", -1);
  return () => {
    const a = left(), b = right();
    if (!a && !b) return;
    pos.addUpdateRange(start * 3, (end - start) * 3);
    pos.needsUpdate = true;
  };
}
