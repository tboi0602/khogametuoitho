import * as T from "three";
import { BIND_JOINTS, BIND_PARTS, HIP_X, LEG_SCALE, PART_INDEX, SIDE, TORSO_SCALE } from "../../../../../logic/ragdoll/anatomy";
import { bodyProfile } from "../body-shape";
import { torso, type Fabric } from "./fabric";

const HIP_Y = BIND_JOINTS.find(([name]) => name === "thighL")![2][1];
const PELVIS_Y = BIND_PARTS[PART_INDEX.pelvis].at[1];
const HIP_WORLD_Y = PELVIS_Y + TORSO_SCALE * (HIP_Y - PELVIS_Y);
const HALF_SEG = 16;
const FULL_SEG = HALF_SEG * 2;
const BRIDGE_STEPS = 4; // 3 interior vertices between front-center and back-center

// Upper rings in standing pelvis space (from waist cap down to the bifurcation split).
// Each ring transitions smoothly from a shirt-tucked waist into the outer hip silhouette.
const WAIST_ROWS: readonly [y: number, rx: number, rz: number, pinch: number, archLift: number][] = [
  [1.06, 0.01, 0.01, 0, 0],
  [1.045, 0.175, 0.16, 0, 0],
  [1.01, 0.228, 0.208, 0, 0],
  [0.97, 0.248, 0.214, 0, 0],
  [0.915, 0.258, 0.198, 0.03, 0],
  [0.865, 0.262, 0.174, 0.09, 0.004],
  [0.822, 0.264, 0.148, 0.22, 0.012],
];

// The shirt covers the top two rings. At 0.948 the surface meets the
// 16-sided trunk in bare-surface.ts, then eases into the wider hip rings.
const PLAIN_WAIST: typeof WAIST_ROWS = [
  [1.055, 0.17, 0.162, 0, 0],
  [0.98, 0.207, 0.198, 0, 0],
  [0.948, 0.214, 0.205, 0, 0],
  [0.928, 0.216, 0.204, 0, 0],
  [0.901, 0.23, 0.197, 0.01, 0],
  [0.865, 0.258, 0.182, 0.069, 0.004],
  [0.822, 0.264, 0.148, 0.22, 0.012],
];

// Leg rings in standing pelvis space (from just below the crotch arch to the knee cap).
// `blend` eases from the split contour into a clean round thigh tube.
const LEG_ROWS: readonly [y: number, rx: number, rz: number, blend: number][] = [
  [0.778, 0.1, 0.108, 0.45],
  [0.736, 0.099, 0.106, 0.88],
  [0.68, 0.098, 0.105, 1],
  [0.605, 0.096, 0.102, 1],
  [0.536, 0.094, 0.098, 1],
  [0.498, 0.09, 0.092, 1],
  [0.468, 0.068, 0.069, 1],
  [0.442, 0.007, 0.007, 1],
];

// Without cuffs or boots the same rings continue over the knee to the ankle.
const SKIN_ROWS: typeof LEG_ROWS = [
  ...LEG_ROWS.slice(0, 3),
  [0.6, 0.092, 0.095, 1], [0.51, 0.088, 0.091, 1], [0.463, 0.086, 0.087, 1],
  [0.43, 0.086, 0.087, 1], [0.391, 0.085, 0.087, 1], [0.318, 0.083, 0.086, 1],
  [0.214, 0.078, 0.079, 1], [0.146, 0.073, 0.074, 1], [0.091, 0.047, 0.051, 1],
];

function skinFor(x: number, y: number, sideHint: -1 | 0 | 1): [number, number, number] {
  // Smooth blend between pelvis and thigh across the hip zone (0.70..0.94).
  const leg = 1 - T.MathUtils.smoothstep(y, 0.7, 0.94);
  if (leg <= 1e-4) return [1, 0, 0];
  if (leg >= 1 - 1e-4 && sideHint !== 0) {
    return sideHint > 0 ? [0, 1, 0] : [0, 0, 1];
  }
  const absX = Math.abs(x);
  const lateral = T.MathUtils.smoothstep(absX, 0.0, 0.085);
  const sign = sideHint !== 0 ? sideHint : x >= 0 ? 1 : -1;
  // Near the centerline arch (x ≈ 0), keep more pelvis influence and symmetric thigh
  // weights so the soft U-arch stretches smoothly without spiking during wide strides.
  const archLeg = leg * (0.28 + 0.72 * lateral);
  const dominant = archLeg * (0.5 + 0.5 * lateral);
  const other = archLeg * (0.5 - 0.5 * lateral);
  const wL = sign > 0 ? dominant : other;
  const wR = sign > 0 ? other : dominant;
  const wP = Math.max(0, 1 - wL - wR);
  return [wP, wL, wR];
}

/**
 * Build one continuous, watertight manifold mesh covering the waist, hips,
 * smooth rounded crotch arch, and both upper legs. Authored in standing world
 * space and converted to bind space via the exact inverse of `LEG_SCALE` and
 * the active Nam/Nữ body profile.
 */
export function pantsBase(f: Fabric, color: T.Color, legExtra = 0, uncovered = false) {
  const pelvis = PART_INDEX.pelvis;
  const thighL = PART_INDEX.thighL;
  const thighR = PART_INDEX.thighR;
  const prof = bodyProfile(f.build);
  const legXZ = LEG_SCALE * prof.legRadius;
  const hipOffset = prof.hipBoneScale - legXZ;
  const hipCenterX = HIP_X * prof.hipBoneScale;

  const coords: [number, number, number][] = [];
  function push(tx: number, ty: number, tz: number, sideHint: -1 | 0 | 1) {
    const [wP, wL, wR] = skinFor(tx, ty, sideHint);
    const scaleXZ = wP + (wL + wR) * legXZ;
    const bx = (tx - (wL - wR) * HIP_X * hipOffset) / scaleXZ;
    // Map waist rows cleanly into the pelvis frame and leg rows into the thigh frame.
    const targetY =
      ty >= HIP_Y ? PELVIS_Y + TORSO_SCALE * (ty - PELVIS_Y) : HIP_WORLD_Y + LEG_SCALE * (ty - HIP_Y);
    const scaleY = wP * TORSO_SCALE + (wL + wR) * LEG_SCALE;
    const by = HIP_Y + (targetY - HIP_WORLD_Y) / scaleY;
    const bz = tz / scaleXZ;
    // Place the dominant bone in slot 0 so skinning tools and tests read the primary influence first.
    if (uncovered && ty < 0.529) {
      const side = sideHint > 0 ? "L" : "R";
      const shin = 1 - T.MathUtils.smoothstep(ty, 0.331, 0.529);
      return f.addVertex(bx, by, bz, color, PART_INDEX[`thigh${side}`], PART_INDEX[`shin${side}`], 0, 1 - shin, shin, 0);
    }
    // Above the hip seam, blend into the chest bone just like shirts and bareSurface so
    // the upper waistband bends with the spine instead of stabbing through shirts on deep leans.
    const chestWeight = ty > 0.97 ? torso(ty)[2] : 0;
    if (chestWeight > 1e-4) {
      const id = f.addVertex(bx, by, bz, color, pelvis, PART_INDEX.chest, 0, 1 - chestWeight, chestWeight, 0);
      coords[id] = [tx, ty, tz];
      return id;
    }
    const ranked: [number, number][] = [
      [pelvis, wP],
      [thighL, wL],
      [thighR, wR],
    ];
    ranked.sort((a, b) => b[1] - a[1]);
    const id = f.addVertex(
      bx,
      by,
      bz,
      color,
      ranked[0][0],
      ranked[1][0],
      ranked[2][0],
      ranked[0][1],
      ranked[1][1],
      ranked[2][1],
    );
    coords[id] = [tx, ty, tz];
    return id;
  }

  function stitch(upper: number[], lower: number[]) {
    const n = upper.length;
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      // Upper -> lower with outward normals (angle sweeps from +Z toward +X -> -Z -> -X).
      f.addTriangle(lower[i], lower[next], upper[i]);
      f.addTriangle(lower[next], upper[next], upper[i]);
    }
  }

  // 1. Waist-to-hip rings (closed 32-vertex rings from top down to split ring).
  const rings: number[][] = [];
  for (const [y, baseRx, baseRz, pinch, archLift] of uncovered ? PLAIN_WAIST : WAIST_ROWS) {
    const [tw, td] = prof.torsoScale(y);
    const rx = (baseRx + (y < 0.96 ? legExtra * T.MathUtils.smoothstep(0.96 - y, 0, 0.14) : 0)) * tw;
    const rz = baseRz * td;
    const ring: number[] = [];
    for (let i = 0; i < FULL_SEG; i++) {
      const a = (2 * Math.PI * i) / FULL_SEG;
      const s = Math.sin(a);
      const c = Math.cos(a);
      const centerWeight = c * c * c * c;
      const edge = uncovered && y === 0.948 && i % 2 ? Math.cos(Math.PI / HALF_SEG) : 1;
      const x = s * rx * edge;
      const z = c * rz * (1 - pinch * centerWeight) * edge;
      const py = y + archLift * centerWeight;
      ring.push(push(x, py, z, 0));
    }
    if (rings.length) stitch(rings[rings.length - 1], ring);
    rings.push(ring);
  }

  // 2. Smooth rounded arch bridge along x = 0 connecting front-center (0) to back-center (HALF_SEG).
  const split = rings[rings.length - 1];
  const front = coords[split[0]];
  const back = coords[split[HALF_SEG]];
  const archApexY = 0.794;
  const bridge: number[] = [split[0]];
  for (let k = 1; k < BRIDGE_STEPS; k++) {
    const t = k / BRIDGE_STEPS;
    const z = T.MathUtils.lerp(front[2], back[2], t);
    const dip = Math.sin(Math.PI * t);
    const y = T.MathUtils.lerp(front[1], archApexY, dip);
    bridge.push(push(0, y, z, 0));
  }
  bridge.push(split[HALF_SEG]);

  // 3. Bifurcate seamlessly into Left and Right leg loops sharing the exact split + bridge vertices.
  const leftLoop = [
    bridge[0],
    ...split.slice(1, HALF_SEG),
    bridge[BRIDGE_STEPS],
    ...bridge.slice(1, BRIDGE_STEPS).reverse(),
  ];
  const rightLoop = [
    bridge[BRIDGE_STEPS],
    ...split.slice(HALF_SEG + 1),
    bridge[0],
    ...bridge.slice(1, BRIDGE_STEPS),
  ];

  for (const [side, topLoop] of [
    ["L", leftLoop],
    ["R", rightLoop],
  ] as const) {
    const sign = SIDE[side];
    const cx = sign * hipCenterX;
    // Measure each top-loop vertex's angle around the thigh axis so rings stay untwisted.
    const angles = topLoop.map((id) => {
      const [px, , pz] = coords[id];
      return Math.atan2(px - cx, pz);
    });
    let prev = topLoop;
    for (const [y, baseRx, baseRz, blend] of uncovered ? SKIN_ROWS : LEG_ROWS) {
      const rx = (baseRx + (y > 0.48 && y < 0.8 ? legExtra : 0)) * prof.legRadius;
      const rz = (baseRz + (y > 0.48 && y < 0.8 ? legExtra * 0.8 : 0)) * prof.legRadius;
      const next: number[] = [];
      for (let i = 0; i < topLoop.length; i++) {
        const [sx, , sz] = coords[topLoop[i]];
        const a = angles[i];
        const ex = cx + Math.sin(a) * rx;
        const ez = Math.cos(a) * rz;
        // Blend smoothly from the split contour at the hip/arch into the pure oval leg.
        const tx = T.MathUtils.lerp(sx, ex, blend);
        const tz = T.MathUtils.lerp(sz, ez, blend);
        next.push(push(tx, y, tz, sign));
      }
      stitch(prev, next);
      prev = next;
    }
  }
}
