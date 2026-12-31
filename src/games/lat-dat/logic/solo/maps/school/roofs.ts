import {
  canteen,
  depth,
  entrance,
  guardhouse,
  main,
  parkingBays,
  point,
  shelter,
  storey,
  wingBack,
  wings,
  type Site,
} from "./plan";
import { restrooms } from "./washrooms";

export type RoofSlope = {
  /** World-space center of the tilted roof slab. */
  x: number;
  y: number;
  z: number;
  /** Slab dimensions in its local frame (before yaw/tilt/roll). */
  w: number;
  h: number;
  d: number;
  /** Intrinsic YXZ Euler angles matching Three.js `CampusMesh.box(..., tilt, roll, yaw)` + site turn. */
  yaw: number;
  tilt: number;
  roll: number;
};

export type Quat = { x: number; y: number; z: number; w: number };

/** Exact quaternion for Three.js `Euler(tilt, yaw, roll, "YXZ")` (= R_y(yaw) * R_x(tilt) * R_z(roll)). */
export function roofQuaternion(yaw: number, tilt: number, roll: number): Quat {
  const cy = Math.cos(yaw / 2),
    sy = Math.sin(yaw / 2);
  const cx = Math.cos(tilt / 2),
    sx = Math.sin(tilt / 2);
  const cz = Math.cos(roll / 2),
    sz = Math.sin(roll / 2);
  return {
    x: cy * sx * cz + sy * cx * sz,
    y: sy * cx * cz - cy * sx * sz,
    z: cy * cx * sz - sy * sx * cz,
    w: cy * cx * cz + sy * sx * sz,
  };
}

function addSlope(
  out: RoofSlope[],
  site: Site,
  lx: number,
  y: number,
  lz: number,
  w: number,
  h: number,
  d: number,
  tilt = 0,
  roll = 0,
) {
  const p = point(site, lx, lz);
  out.push({
    x: p.x,
    y,
    z: p.z,
    w,
    h,
    d,
    yaw: (site.turn * Math.PI) / 2,
    tilt,
    roll,
  });
}

function addGableRoof(
  out: RoofSlope[],
  site: Site,
  baseY: number,
  centerZ: number,
  w: number,
  yOff: number,
  d: number,
  pitch = 0.264,
) {
  const len = d / 2 / Math.cos(pitch);
  for (const s of [-1, 1]) {
    addSlope(out, site, 0, baseY + yOff + 0.66, centerZ + (d * s) / 4, w, 0.22, len, s * pitch, 0);
  }
}

/**
 * Every pitched/sloped roof and overhanging eave in THCS Nguyễn Thái Bình, matching the exact
 * Three.js visual geometry in `buildings.ts`, `courtyard.ts`, `service-details.ts`, `palm-hut.ts`,
 * `washrooms.ts`, and `sports.ts`. Shared by Rapier3D physics and camera collision raycasts.
 */
export function campusRoofs(): RoofSlope[] {
  const out: RoofSlope[] = [];

  // 1. Pitched clay roofs on all 3 school wings (`main`, `left`, `rear`)
  for (const wing of wings) {
    const rear = wingBack(wing.id);
    const center = (rear + depth / 2) / 2;
    const span = depth / 2 - rear;
    const topBase = wing.base + (wing.floors - 1) * storey;
    addGableRoof(out, wing, topBase, center, wing.span + 1, storey + 0.47, span + 0.98);
  }

  // 2. First-floor terracotta eaves around `main` wing (front left/right & side gable overhangs)
  for (const side of [-1, 1]) {
    addSlope(
      out,
      main,
      side * (main.span / 4 + entrance.width / 4),
      main.base + 3.59,
      4.92,
      (main.span - entrance.width) / 2,
      0.18,
      0.99,
      0.24,
      0,
    );
    addSlope(out, main, side * (main.span / 2 + 0.12), main.base + 3.59, 3.81, 0.99, 0.18, 3.23, 0, -side * 0.24);
  }

  // 3. Shaded metal walkway shelter beside Music room (`courtyard.ts`)
  for (const s of [-1, 1]) {
    addSlope(out, shelter, 0, 3.35, s * 1.79, 9.45, 0.18, 3.63, s * 0.17, 0);
  }

  // 4. Guardhouse pitched tiled roof (`service-details.ts`)
  addGableRoof(out, guardhouse, guardhouse.base, 0, guardhouse.width + 1, 3.32, guardhouse.depth + 1.05);

  // 5. Canteen palm thatch roof (`palm-hut.ts`)
  {
    const pitch = 0.325;
    const slope = Math.tan(pitch);
    const run = canteen.depth / 2;
    const eave = run + 0.72;
    const ridge = 3.29 + run * slope;
    const mid = eave / 2;
    const len = eave / Math.cos(pitch);
    for (const s of [-1, 1]) {
      addSlope(out, canteen, 0, canteen.base + ridge + 0.04 - mid * slope, s * mid, canteen.width + 1.53, 0.22, len, s * pitch, 0);
    }
  }

  // 6. Student & Teacher washroom pitched corrugated roofs (`washrooms.ts`)
  for (const s of restrooms) {
    const d = s.depth / 2;
    const extended = s.staff ? 0.48 : 1.54;
    const slope = 0.73 / d;
    for (const sign of [-1, 1]) {
      const span = d + (sign > 0 ? extended : 0.46);
      const angle = sign * Math.atan(slope);
      const y = 4.04 - (span * slope) / 2;
      addSlope(out, s, 0, y, (sign * span) / 2, s.width + 0.76, 0.18, span / Math.cos(angle), angle, 0);
    }
  }

  // 7. All 9 student bicycle parking shed roofs (`sports.ts`)
  for (const bay of parkingBays) {
    for (const s of [-1, 1]) {
      addSlope(out, bay, 0, 3.16, s * 1.57, 14, 0.18, 3.24, s * 0.227, 0);
    }
  }

  return out;
}

/** Rotate vector `v` by the inverse of quaternion `q` (world -> local roof OBB space). */
function invRotate(q: Quat, x: number, y: number, z: number) {
  // Inverse of unit quaternion (x, y, z, w) is (-x, -y, -z, w).
  const qx = -q.x,
    qy = -q.y,
    qz = -q.z,
    qw = q.w;
  const tx = 2 * (qy * z - qz * y);
  const ty = 2 * (qz * x - qx * z);
  const tz = 2 * (qx * y - qy * x);
  return {
    x: x + qw * tx + (qy * tz - qz * ty),
    y: y + qw * ty + (qz * tx - qx * tz),
    z: z + qw * tz + (qx * ty - qy * tx),
  };
}

/** Rotate vector `v` forward by quaternion `q` (local roof OBB space -> world space). */
function fwdRotate(q: Quat, x: number, y: number, z: number) {
  const tx = 2 * (q.y * z - q.z * y);
  const ty = 2 * (q.z * x - q.x * z);
  const tz = 2 * (q.x * y - q.y * x);
  return {
    x: x + q.w * tx + (q.y * tz - q.z * ty),
    y: y + q.w * ty + (q.z * tx - q.x * tz),
    z: z + q.w * tz + (q.x * ty - q.y * tx),
  };
}

export type PreparedRoof = RoofSlope & {
  quat: Quat;
  hx: number;
  hy: number;
  hz: number;
  /** World-space broadphase bounding sphere radius. */
  boundR: number;
};

export function prepareRoofs(roofs = campusRoofs()): PreparedRoof[] {
  return roofs.map((r) => {
    const hx = r.w / 2,
      hy = r.h / 2,
      hz = r.d / 2;
    return {
      ...r,
      quat: roofQuaternion(r.yaw, r.tilt, r.roll),
      hx,
      hy,
      hz,
      boundR: Math.hypot(hx, hy, hz),
    };
  });
}

/** Exact oriented-box ray distance for camera collision against every pitched roof. */
export function roofRayDistance(
  roofs: readonly PreparedRoof[],
  origin: { x: number; y: number; z: number },
  dir: { x: number; y: number; z: number },
  distance: number,
  padding = 0,
) {
  let limit = distance;
  for (const r of roofs) {
    const ox = origin.x - r.x,
      oy = origin.y - r.y,
      oz = origin.z - r.z;
    // Fast broadphase: skip roofs farther than the current ray length + radius + padding.
    const maxReach = limit + r.boundR + padding;
    if (ox * ox + oy * oy + oz * oz > maxReach * maxReach) continue;

    const lo = invRotate(r.quat, ox, oy, oz);
    const ld = invRotate(r.quat, dir.x, dir.y, dir.z);

    const ex = r.hx + padding,
      ey = r.hy + padding,
      ez = r.hz + padding;

    let tMin = -Infinity,
      tMax = limit - 0.004;
    let miss = false;
    for (let axis = 0; axis < 3; axis++) {
      const o = axis === 0 ? lo.x : axis === 1 ? lo.y : lo.z;
      const d = axis === 0 ? ld.x : axis === 1 ? ld.y : ld.z;
      const e = axis === 0 ? ex : axis === 1 ? ey : ez;
      if (Math.abs(d) < 1e-6) {
        if (o < -e || o > e) {
          miss = true;
          break;
        }
      } else {
        const a = (-e - o) / d;
        const b = (e - o) / d;
        tMin = Math.max(tMin, Math.min(a, b));
        tMax = Math.min(tMax, Math.max(a, b));
        if (tMin >= tMax) {
          miss = true;
          break;
        }
      }
    }
    if (miss || tMax <= 0) continue;
    if (tMin >= 0) {
      limit = Math.min(limit, tMin);
    } else {
      // Origin is inside the padded margin: block only if inside core OR heading deeper into the roof core.
      const cx = Math.max(-r.hx, Math.min(r.hx, lo.x));
      const cy = Math.max(-r.hy, Math.min(r.hy, lo.y));
      const cz = Math.max(-r.hz, Math.min(r.hz, lo.z));
      const toCoreX = cx - lo.x,
        toCoreY = cy - lo.y,
        toCoreZ = cz - lo.z;
      const insideCore = toCoreX * toCoreX + toCoreY * toCoreY + toCoreZ * toCoreZ < 1e-6;
      if (insideCore || ld.x * toCoreX + ld.y * toCoreY + ld.z * toCoreZ > 1e-4) {
        return 0;
      }
    }
  }
  return limit;
}

/** Pushes a camera point out of any sloped roof slab + clearance shell along the shortest local face normal. */
export function pushOutOfRoofs(
  roofs: readonly PreparedRoof[],
  p: { x: number; y: number; z: number },
  clearance: number,
) {
  for (const r of roofs) {
    const ox = p.x - r.x,
      oy = p.y - r.y,
      oz = p.z - r.z;
    const bound = r.boundR + clearance;
    if (ox * ox + oy * oy + oz * oz > bound * bound) continue;
    const lo = invRotate(r.quat, ox, oy, oz);
    const ex = r.hx + clearance,
      ey = r.hy + clearance,
      ez = r.hz + clearance;
    if (Math.abs(lo.x) >= ex || Math.abs(lo.y) >= ey || Math.abs(lo.z) >= ez) continue;
    const px = ex - Math.abs(lo.x);
    const py = ey - Math.abs(lo.y);
    const pz = ez - Math.abs(lo.z);
    let dx = 0,
      dy = 0,
      dz = 0;
    if (py <= px && py <= pz) dy = (lo.y >= 0 ? 1 : -1) * py;
    else if (px <= pz) dx = (lo.x >= 0 ? 1 : -1) * px;
    else dz = (lo.z >= 0 ? 1 : -1) * pz;
    const wPush = fwdRotate(r.quat, dx, dy, dz);
    p.x += wPush.x;
    p.y += wPush.y;
    p.z += wPush.z;
  }
}
