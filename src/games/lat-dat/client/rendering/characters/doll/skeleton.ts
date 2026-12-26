import * as T from "three";
import { BIND_JOINTS as JOINTS, BIND_PARTS as PARTS, PART_INDEX, type PartName } from "../../../../logic/ragdoll/anatomy";
import { armPose, type HeldItems } from "./arm-pose";
import { createAnkles } from "./ankles";
import { poseLimits } from "./pose-limits";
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
  ankles: T.Bone[];
  /** Per part, a frame at the physics body's centre (where hats, faces and outfit pieces were designed). */
  sockets: T.Object3D[];
  /** Copies the physics parts' transforms (world, in `PARTS` order) onto the skeleton. */
  pose(targets: readonly T.Object3D[], dt: number, held?: HeldItems): void;
};

/**
 * Fit the upper segment from the elbow to the cap of a sleeve.
 * Only the bind transform changes, so the hand stays
 * at the physical grip point when switching outfits or lifting an arm.
 */
export function fitUpperArm(skeleton: T.Skeleton, side: "L" | "R") {
  const upper = PART_INDEX[`upperArm${side}`];
  const elbow = skeleton.bones[PART_INDEX[`lowerArm${side}`]].position;
  const bind = skeleton.boneInverses[upper];
  const fromElbow = bind.clone().premultiply(new T.Matrix4().makeTranslation(0, -elbow.y, 0));
  const axis = new T.Vector3(0, 1, 0), direction = new T.Vector3();
  const rotation = new T.Quaternion(), stretch = new T.Vector3();
  const drop = 0.105;
  return () => {
    rotation.copy(skeleton.bones[upper].quaternion).invert();
    direction.set(0, -drop, 0).applyQuaternion(rotation).sub(elbow);
    stretch.set(1, direction.length() / (-elbow.y - drop), 1);
    rotation.setFromUnitVectors(axis, direction.normalize());
    bind.compose(elbow, rotation, stretch).multiply(fromElbow);
  };
}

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
  const inverse = new T.Quaternion(), relative = new T.Quaternion();
  const { trunkRotation, hipRotation, kneeRotation } = poseLimits();
  const up = new T.Vector3(0, 1, 0);
  const targetAxis = new T.Vector3();
  const poseArm = armPose();
  const visual = PARTS.map(() => new T.Quaternion());
  const feet = createAnkles(bones);
  let posed = false;
  return {
    bones,
    ankles: feet.ankles,
    sockets,
    pose(targets, dt, held) {
      // PARTS is ordered parent first. Measure reach in the corrected shoulder
      // frame to preserve the direction of a planted hand.
      // Snap the first pose so a newly visible player starts in the right stance.
      const step = posed ? dt : 0;
      if (posed) feet.reset();
      posed = true;
      bones[PART_INDEX.pelvis].position.copy(targets[PART_INDEX.pelvis].position);
      PARTS.forEach((spec, i) => {
        const parent = PARENT[spec.name];
        const local = bones[i].quaternion;
        if (!parent) {
          visual[i].copy(targets[i].quaternion).normalize();
          local.copy(visual[i]);
          return;
        }
        const base = visual[PART_INDEX[parent]];
        inverse.copy(base).invert();
        if (spec.name === "head" || spec.name === "chest") {
          relative.copy(inverse).multiply(targets[i].quaternion).normalize();
          trunkRotation(spec.name, local, relative, step);
        } else if (spec.name === "thighL" || spec.name === "thighR") {
          targetAxis.copy(up).applyQuaternion(targets[i].quaternion).applyQuaternion(inverse).normalize();
          hipRotation(spec.name === "thighL", local, targetAxis, step);
        } else if (spec.name === "shinL" || spec.name === "shinR") {
          inverse.copy(targets[PART_INDEX[parent]].quaternion).invert();
          targetAxis.copy(up).applyQuaternion(targets[i].quaternion).applyQuaternion(inverse).normalize();
          kneeRotation(local, targetAxis, step);
        } else if (spec.name === "upperArmL" || spec.name === "upperArmR") {
          const side = spec.name === "upperArmL" ? "L" : "R";
          const carrying = (side === "L" ? held?.left : held?.right) !== undefined;
          poseArm(side, local, bones[PART_INDEX[`lowerArm${side}`]].quaternion, base, targets, carrying, dt);
        }
        visual[i].multiplyQuaternions(base, local);
      });
      feet.pose(visual, targets, step);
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
