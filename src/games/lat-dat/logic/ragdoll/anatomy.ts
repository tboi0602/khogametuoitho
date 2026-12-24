// Shared body plan of the doll: used by the physics ragdoll and by the renderer, so both stay in sync.
// Offsets are in metres from the feet, standing, facing +Z.
export type Shape = { kind: "ball"; radius: number } | { kind: "capsule"; half: number; radius: number };
export type PartName =
  | "pelvis" | "chest" | "head"
  | "upperArmL" | "lowerArmL" | "upperArmR" | "lowerArmR"
  | "thighL" | "shinL" | "thighR" | "shinR";

export type PartSpec = { name: PartName; shape: Shape; at: [number, number, number]; mass: number };

const SHOULDER_X = 0.36;
const HIP_X = 0.12;

export const PARTS: readonly PartSpec[] = [
  { name: "pelvis", shape: { kind: "ball", radius: 0.2 }, at: [0, 0.98, 0], mass: 14 },
  { name: "chest", shape: { kind: "capsule", half: 0.1, radius: 0.25 }, at: [0, 1.34, 0], mass: 20 },
  { name: "head", shape: { kind: "ball", radius: 0.21 }, at: [0, 1.88, 0], mass: 5 },
  { name: "upperArmL", shape: { kind: "capsule", half: 0.1, radius: 0.075 }, at: [SHOULDER_X, 1.44, 0], mass: 2 },
  { name: "lowerArmL", shape: { kind: "capsule", half: 0.1, radius: 0.08 }, at: [SHOULDER_X, 1.14, 0], mass: 1.6 },
  { name: "upperArmR", shape: { kind: "capsule", half: 0.1, radius: 0.075 }, at: [-SHOULDER_X, 1.44, 0], mass: 2 },
  { name: "lowerArmR", shape: { kind: "capsule", half: 0.1, radius: 0.08 }, at: [-SHOULDER_X, 1.14, 0], mass: 1.6 },
  { name: "thighL", shape: { kind: "capsule", half: 0.12, radius: 0.1 }, at: [HIP_X, 0.62, 0], mass: 4 },
  { name: "shinL", shape: { kind: "capsule", half: 0.12, radius: 0.09 }, at: [HIP_X, 0.25, 0], mass: 3 },
  { name: "thighR", shape: { kind: "capsule", half: 0.12, radius: 0.1 }, at: [-HIP_X, 0.62, 0], mass: 4 },
  { name: "shinR", shape: { kind: "capsule", half: 0.12, radius: 0.09 }, at: [-HIP_X, 0.25, 0], mass: 3 },
];

export const PART_INDEX = Object.fromEntries(PARTS.map((p, i) => [p.name, i])) as Record<PartName, number>;
export const TOTAL_MASS = PARTS.reduce((sum, p) => sum + p.mass, 0);

/** Joints as [child, parent, pivot in standing space]. */
export const JOINTS: readonly [PartName, PartName, [number, number, number]][] = [
  ["chest", "pelvis", [0, 1.1, 0]],
  ["head", "chest", [0, 1.68, 0]],
  ["upperArmL", "chest", [SHOULDER_X, 1.6, 0]],
  ["lowerArmL", "upperArmL", [SHOULDER_X, 1.29, 0]],
  ["upperArmR", "chest", [-SHOULDER_X, 1.6, 0]],
  ["lowerArmR", "upperArmR", [-SHOULDER_X, 1.29, 0]],
  ["thighL", "pelvis", [HIP_X, 0.84, 0]],
  ["shinL", "thighL", [HIP_X, 0.43, 0]],
  ["thighR", "pelvis", [-HIP_X, 0.84, 0]],
  ["shinR", "thighR", [-HIP_X, 0.43, 0]],
];

/** Grip point at the end of each forearm, in the forearm's local frame. */
export const HAND_LOCAL: [number, number, number] = [0, -0.2, 0];
/** Facing +Z, the doll's left side is +X. */
export const SIDE = { L: 1, R: -1 } as const;
export type Side = keyof typeof SIDE;
/** Shoulder pivot in the chest's local frame. */
export const shoulderLocal = (side: Side): [number, number, number] => [SIDE[side] * SHOULDER_X, 0.26, 0];

export const STAND_HEIGHT = PARTS[0].at[1];
