// Shared body plan of the doll: used by the physics ragdoll and by the renderer, so both stay in sync.
// Offsets are in metres from the feet, standing, facing +Z.
export type Shape = { kind: "ball"; radius: number } | { kind: "capsule"; half: number; radius: number };
export type PartName =
  | "pelvis" | "chest" | "head"
  | "upperArmL" | "lowerArmL" | "upperArmR" | "lowerArmR"
  | "thighL" | "shinL" | "thighR" | "shinR";

export type PartSpec = { name: PartName; shape: Shape; at: [number, number, number]; mass: number };

const SHOULDER_X = 0.36;
export const HIP_X = 0.17;

export const BIND_PARTS: readonly PartSpec[] = [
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

/** Joints as [child, parent, pivot in standing space]. */
export const BIND_JOINTS: readonly [PartName, PartName, [number, number, number]][] = [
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

// The authored mesh stays in bind space. Shorten the legs into cute stubby proportions
// and lengthen the torso vertically so the trunk-to-leg ratio is ~2:1 while preserving total height and arm reach.
export const LEG_SCALE = 0.6;
export const TORSO_SCALE = 1.18;
export const ARM_SCALE = 1.5225;
/** Grip point at the end of each forearm, in the forearm's local frame. */
export const HAND_LOCAL: [number, number, number] = [0, -0.2 * ARM_SCALE, 0];
// Leave the same rounded palm between the capsule's end centre and the grip.
const ARM_HALF = -HAND_LOCAL[1] - 0.106;
const HIP_Y = 0.84;
const SHOULDER_Y = 1.6;
const HEAD_JOINT_Y = 1.68;
const HIP_REST_Y = HIP_Y * LEG_SCALE;
const SHOULDER_REST_Y = HIP_REST_Y + (SHOULDER_Y - HIP_Y) * TORSO_SCALE;
const HEAD_JOINT_REST_Y = HIP_REST_Y + (HEAD_JOINT_Y - HIP_Y) * TORSO_SCALE;
function restY(name: PartName, y: number) {
  if (name.startsWith("thigh") || name.startsWith("shin")) return y * LEG_SCALE;
  if (name.includes("Arm")) return SHOULDER_REST_Y + (y - SHOULDER_Y) * ARM_SCALE;
  if (name === "head") return HEAD_JOINT_REST_Y + (y - HEAD_JOINT_Y);
  return HIP_REST_Y + (y - HIP_Y) * TORSO_SCALE;
}

export const PARTS: readonly PartSpec[] = BIND_PARTS.map(({ name, at, shape, mass }) => {
  let collider: Shape = shape;
  if (shape.kind === "capsule") {
    if (name.startsWith("upperArm")) collider = { ...shape, half: ARM_HALF, radius: 0.08 };
    if (name.startsWith("lowerArm")) collider = { ...shape, half: ARM_HALF, radius: 0.09 };
    if (name.startsWith("thigh") || name.startsWith("shin")) collider = { ...shape, half: 0.06 };
  }
  if (name === "head") collider = { kind: "ball", radius: 0.35 };
  if (name === "pelvis") collider = { kind: "ball", radius: 0.29 };
  return { name, at: [at[0], restY(name, at[1]), at[2]], shape: collider, mass };
});
export const JOINTS: typeof BIND_JOINTS = BIND_JOINTS.map(([child, parent, [x, y, z]]) =>
  [child, parent, [x, restY(child, y), z]],
);

export const PART_INDEX = Object.fromEntries(PARTS.map((p, i) => [p.name, i])) as Record<PartName, number>;
export const TOTAL_MASS = PARTS.reduce((sum, p) => sum + p.mass, 0);

/** Shoulder to fingertip with the elbow straight, in metres. */
export const ARM_LENGTH = SHOULDER_REST_Y - PARTS[PART_INDEX.lowerArmL].at[1] - HAND_LOCAL[1];
/** Facing +Z, the doll's left side is +X. */
export const SIDE = { L: 1, R: -1 } as const;
export type Side = keyof typeof SIDE;
/** Shoulder pivot in the chest's local frame. */
export const shoulderLocal = (side: Side): [number, number, number] => [SIDE[side] * SHOULDER_X, 0.26 * TORSO_SCALE, 0];

export const STAND_HEIGHT = PARTS[0].at[1];
