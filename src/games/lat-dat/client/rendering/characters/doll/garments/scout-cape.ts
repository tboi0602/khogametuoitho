import * as T from "three";
import { PART_INDEX, type Side } from "../../../../../logic/ragdoll/anatomy";
import { tint, torso, type Fabric, type Section } from "./fabric";

const green = new T.Color("#284934");

/** The mantle hangs from the hood behind the sleeves. Its free edges stop
 * behind the arm sockets, leaving the whole forward swing open. */
export function scoutCape({ wrap, loft, sections }: Fabric) {
  sections.cape = wrap([
    [0.686, 0.482, 0.323, -0.12, 1.92],
    [0.919, 0.466, 0.383, -0.077, 2.01],
    [1.125, 0.456, 0.422, -0.031, 2.08],
    [1.272, 0.433, 0.413, 0.005, 2.15],
    [1.432, 0.413, 0.35, -0.012, 2.23],
    [1.533, 0.371, 0.293, -0.025, 2.23],
    [1.618, 0.313, 0.216, -0.032, 2.22],
    [1.676, 0.215, 0.163, -0.058, 2.08],
  ], green, 0.018, tint(green, -0.16));

  // A close, separate collar sits inside the shoulders, over the jacket.
  loft("chest", [
    [1.522, 0.221, 0.178, -0.136], [1.567, 0.295, 0.215, -0.13],
    [1.632, 0.31, 0.214, -0.133], [1.705, 0.254, 0.158, -0.143],
    [1.722, 0.178, 0.116, -0.154],
  ], green, 28);
  loft("chest", [
    [1.514, 0.051, 0.033, 0.266], [1.55, 0.188, 0.105, 0.193],
    [1.601, 0.26, 0.215, 0.055], [1.647, 0.271, 0.23, 0.009],
    [1.687, 0.218, 0.203], [1.693, 0.132, 0.154],
  ], green, 32);
  loft(torso, [
    [1.528, 0.004, 0.005, 0.302], [1.54, 0.027, 0.013, 0.304],
    [1.565, 0.028, 0.015, 0.301], [1.582, 0.004, 0.004, 0.287],
  ], new T.Color("#edc363"), 12);
}

// When an arm swings backwards the corresponding edge gathers towards the
// spine. Keep the lining coincident and leave the shield and clasp in place.
export function capeMotion(suit: T.SkinnedMesh, { start, end }: Section) {
  const pos = suit.geometry.getAttribute("position") as T.BufferAttribute;
  const bones = suit.skeleton.bones;
  const axis = new T.Vector3();
  const smooth = T.MathUtils.smoothstep;

  function edge(side: Side, sign: number) {
    const upper = bones[PART_INDEX[`upperArm${side}`]];
    const lower = bones[PART_INDEX[`lowerArm${side}`]];
    const vertices: { i: number; x: number; z: number; fold: number; lowerWeight: number }[] = [];
    for (let i = start; i < end; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const width = sign * x;
      if (width < 0.14) continue;
      // Compress just the outer pleat. The rolled edge remains outside the coat.
      const fold = (width - 0.14) * 0.79;
      vertices.push({ i, x, z, fold, lowerWeight: 1 - smooth(pos.getY(i), 1.06, 1.37) });
    }
    let lastTop = 0, lastBottom = 0;
    return () => {
      axis.set(0, -1, 0).applyQuaternion(upper.quaternion);
      const elbowZ = -axis.z, elbowX = sign * axis.x;
      const top = smooth(elbowZ, 0.03, 0.28) * (1 - smooth(elbowX, 0.1, 0.68));
      axis.set(0, -1, 0).applyQuaternion(lower.quaternion).applyQuaternion(upper.quaternion);
      const bottom = smooth(elbowZ - axis.z, 0.04, 0.32) * (1 - smooth(elbowX + sign * axis.x, 0.12, 0.64));
      if (Math.abs(lastTop - top) + Math.abs(lastBottom - bottom) < 0.001) return false;
      lastTop = top;
      lastBottom = bottom;
      for (const v of vertices) {
        const shift = v.fold * T.MathUtils.lerp(top, bottom, v.lowerWeight);
        pos.setX(v.i, v.x - sign * shift);
        pos.setZ(v.i, v.z - 0.6 * shift);
      }
      return true;
    };
  }

  const left = edge("L", 1), right = edge("R", -1);
  return () => {
    const movedLeft = left(), movedRight = right();
    if (!movedLeft && !movedRight) return;
    pos.addUpdateRange(start * 3, (end - start) * 3);
    pos.needsUpdate = true;
  };
}
