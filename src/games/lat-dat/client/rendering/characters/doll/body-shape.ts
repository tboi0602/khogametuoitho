import type { BodyBuild } from "../../../../logic/look";

/**
 * Visual silhouette profile for Male ("Nam") vs Female ("Nữ") chibi builds.
 * Physics colliders in `anatomy.ts` stay identical for 100% fair gameplay;
 * these profiles shape only the visual skeleton pivots, garment lofts, and bare-arm radius.
 */
export type BodyProfile = {
  /** Shoulder bone pivot X multiplier relative to bind SHOULDER_X (0.36). */
  shoulderScale: number;
  /** Radial arm, hand, and sleeve thickness multiplier around each arm axis. */
  armRadius: number;
  /** Thigh/hip pivot X multiplier relative to bind HIP_X (0.17). */
  hipBoneScale: number;
  /** Radial thigh, shin, trouser, and shoe thickness multiplier around each leg axis. */
  legRadius: number;
  /** Adorable chibi head bone scale [x, y, z]. */
  headScale: readonly [number, number, number];
  /** Slight vertical tuck of the head onto the neck. */
  headDrop: number;
  /** Torso width & depth multiplier by bind height y. */
  torsoScale(y: number): [width: number, depth: number];
};

type TorsoRow = readonly [y: number, width: number, depth: number];

// Sturdy sporty chibi male build (preserves full shoulder/cape clearance and athletic trunk).
const MALE_TORSO: readonly TorsoRow[] = [
  [0.7, 1.0, 1.0],
  [1.04, 1.0, 1.0],
  [1.36, 1.01, 1.0],
  [1.54, 1.02, 1.0],
  [1.72, 1.0, 1.0],
];

// Clearly slimmer feminine silhouette: soft hips -> visibly cinched chibi waist -> slender sloping shoulders.
const FEMALE_TORSO: readonly TorsoRow[] = [
  [0.7, 0.92, 0.89],
  [0.86, 0.91, 0.88],
  [1.00, 0.84, 0.83],
  [1.14, 0.74, 0.76],
  [1.26, 0.75, 0.78],
  [1.40, 0.81, 0.83],
  [1.52, 0.83, 0.83],
  [1.62, 0.82, 0.82],
  [1.72, 0.81, 0.81],
];

function sampleTorso(rows: readonly TorsoRow[], y: number): [number, number] {
  if (y <= rows[0][0]) return [rows[0][1], rows[0][2]];
  const last = rows[rows.length - 1];
  if (y >= last[0]) return [last[1], last[2]];
  let i = 1;
  while (rows[i][0] < y) i++;
  const a = rows[i - 1], b = rows[i];
  const t = (y - a[0]) / (b[0] - a[0]);
  return [a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])];
}

export const BODY_PROFILES: Record<BodyBuild, BodyProfile> = {
  male: {
    shoulderScale: 1.0,
    armRadius: 0.96,
    hipBoneScale: 1.0,
    legRadius: 1.0,
    headScale: [1.36, 1.34, 1.36],
    headDrop: 0.055,
    torsoScale: (y) => sampleTorso(MALE_TORSO, y),
  },
  female: {
    shoulderScale: 0.83,
    armRadius: 0.76,
    hipBoneScale: 0.90,
    legRadius: 0.80,
    headScale: [1.33, 1.29, 1.33],
    headDrop: 0.058,
    torsoScale: (y) => sampleTorso(FEMALE_TORSO, y),
  },
};

export function bodyProfile(build: BodyBuild = "male"): BodyProfile {
  return BODY_PROFILES[build];
}
