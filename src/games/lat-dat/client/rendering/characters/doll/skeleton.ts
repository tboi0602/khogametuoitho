import * as T from "three";
import { JOINTS, PARTS, PART_INDEX, type PartName } from "../../../../logic/ragdoll/anatomy";
import type { Group, Kind } from "./sculpt";

/**
 * A real bone hierarchy for the sculpted body. Each bone pivots at its physics joint, and only
 * the *rotations* of the physics parts are copied (relative to the parent); bone offsets stay at
 * their rest lengths. Joints therefore never pull apart, and skinning bends the surface
 * smoothly around each pivot instead of stretching between drifting bodies.
 */

type Vec = [number, number, number];

const PARENT = {} as Record<PartName, PartName | null>;
const PIVOT = {} as Record<PartName, Vec>;
PARENT.pelvis = null;
PIVOT.pelvis = [...PARTS[PART_INDEX.pelvis].at];
for (const [child, parent, pivot] of JOINTS) { PARENT[child] = parent; PIVOT[child] = pivot; }

/** How far (m) the bend of each joint spreads into the surface on both sides. */
const SOFTNESS: Record<PartName, number> = {
  pelvis: 0, chest: 0.14, head: 0.07,
  // Wide at shoulders and hips: the arms and legs grow out of a broad, soft trunk.
  upperArmL: 0.13, upperArmR: 0.13, lowerArmL: 0.06, lowerArmR: 0.06,
  thighL: 0.11, thighR: 0.11, shinL: 0.06, shinR: 0.06,
};

export type Rig = {
  bones: T.Bone[];
  /** Per part, a frame at the physics body's centre (where hats, faces and outfit pieces were designed). */
  sockets: T.Object3D[];
  /** Copies the physics parts' transforms (world, in `PARTS` order) onto the skeleton. */
  pose(targets: readonly T.Object3D[]): void;
};

export function createRig(): Rig {
  const bones = PARTS.map(() => new T.Bone());
  const sockets = PARTS.map(() => new T.Object3D());
  PARTS.forEach((spec, i) => {
    const bone = bones[i];
    const parent = PARENT[spec.name];
    const pivot = PIVOT[spec.name];
    if (parent) {
      const from = PIVOT[parent];
      bone.position.set(pivot[0] - from[0], pivot[1] - from[1], pivot[2] - from[2]);
      bones[PART_INDEX[parent]].add(bone);
    } else {
      bone.position.set(...pivot);
    }
    sockets[i].position.set(spec.at[0] - pivot[0], spec.at[1] - pivot[1], spec.at[2] - pivot[2]);
    bone.add(sockets[i]);
  });
  const inverse = new T.Quaternion();
  return {
    bones,
    sockets,
    pose(targets) {
      // The root follows the pelvis body; every other bone only turns relative to its parent.
      bones[PART_INDEX.pelvis].position.copy(targets[PART_INDEX.pelvis].position);
      PARTS.forEach((spec, i) => {
        const parent = PARENT[spec.name];
        if (!parent) { bones[i].quaternion.copy(targets[i].quaternion); return; }
        inverse.copy(targets[PART_INDEX[parent]].quaternion).invert();
        bones[i].quaternion.copy(inverse).multiply(targets[i].quaternion);
      });
    },
  };
}

/** The bone that carries a surface point, before blending across joints. */
function ownBone(kind: Kind, group: Group, y: number): PartName {
  if (group === "armL" || group === "armR") {
    const side = group === "armL" ? "L" : "R";
    return kind === "upperArm" && y > PIVOT[`lowerArm${side}`][1] ? `upperArm${side}` : `lowerArm${side}`;
  }
  if (group === "legL" || group === "legR") {
    const side = group === "legL" ? "L" : "R";
    return y > PIVOT[`shin${side}`][1] ? `thigh${side}` : `shin${side}`;
  }
  if (y < PIVOT.chest[1]) return "pelvis";
  return y < PIVOT.head[1] ? "chest" : "head";
}

/**
 * Skin weights: a point belongs to its own bone, and near any joint of that bone it also
 * follows the bone on the other side, fading with distance from the pivot. At the pivot itself
 * the two are equal, so the surface is continuous across the bend.
 */
export function skinWeights(positions: Float32Array, kinds: readonly Kind[], groups: readonly Group[]) {
  const count = positions.length / 3;
  const index = new Uint16Array(count * 4);
  const weight = new Float32Array(count * 4);
  for (let v = 0; v < count; v++) {
    const x = positions[v * 3], y = positions[v * 3 + 1], z = positions[v * 3 + 2];
    const own = ownBone(kinds[v], groups[v], y);
    const scores = new Map<PartName, number>([[own, 1]]);
    for (const [child, parent, pivot] of JOINTS) {
      if (child !== own && parent !== own) continue;
      const other = child === own ? parent : child;
      const d = Math.hypot(x - pivot[0], y - pivot[1], z - pivot[2]) / SOFTNESS[child];
      const w = Math.exp(-d * d);
      if (w > 1e-3) scores.set(other, (scores.get(other) ?? 0) + w);
    }
    const best = [...scores].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const total = best.reduce((s, [, w]) => s + w, 0);
    best.forEach(([bone, w], k) => {
      index[v * 4 + k] = PART_INDEX[bone];
      weight[v * 4 + k] = w / total;
    });
  }
  return { index, weight };
}
