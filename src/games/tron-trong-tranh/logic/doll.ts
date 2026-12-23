import type { MapId } from "./maps/catalog";
import { world, overlap, type Box } from "./maps/world";

export type Body = {
  mapId?: MapId;
  steps?: number;
  y?: number;
  running?: boolean;
  crouch?: boolean;
  scale?: number;
  x: number;
  z: number;
  pose: number;
  turn: number;
};

/**
 * 25 states: index 0 is default Standing, followed by 3 pages x 8 sectors
 * modelled after the original Meccha Chameleon radial pose wheel.
 */
export const poses = [
  "Đứng",
  // Trang 1/3 — Cơ bản & Bám
  "Nằm chống đầu",
  "Uốn cầu",
  "Giơ tay chữ U",
  "Đứng nghiêng",
  "Nằm ngửa",
  "Đứng nghiêm",
  "Cuộn tròn",
  "Nằm sấp",
  // Trang 2/3 — Biến hình khối
  "Dang tay T-Pose",
  "Trồng cây chuối",
  "Quỳ gối",
  "Ngôi sao chữ X",
  "Nằm dang tay",
  "Ngồi ngả lưng",
  "Ôm gối co tròn",
  "Gập chữ L",
  // Trang 3/3 — Sáng tạo & Tượng
  "Cột thẳng ép tay",
  "Chống nạnh",
  "Vẫy một tay",
  "Lạy sát sàn",
  "Plank thấp",
  "Nằm nghiêng",
  "Ngồi khoanh chân",
  "Đứng một chân",
] as const;

/** Unified 1:1 world height (metres) shared by hiders and seekers. */
export const dollScale = 1.48;
/** Pose index used when holding crouch (V). */
export const crouchPose = 15;

export function activePose(p: Pick<Body, "pose" | "crouch">) {
  return p.crouch ? crouchPose : p.pose;
}

export function bodyScale(p: Pick<Body, "scale">) {
  return dollScale * (p.scale ?? 1);
}

export type Bone = {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
  r: number;
  index: number;
};

/**
 * Local bone rig normalized to height ~1.00 (scaled by dollScale = 1.48 m).
 * Sculpted to match the official Meccha Chameleon white clay figurine:
 * - Round head (r=0.114) sitting low on a short compact collar (no long stick neck)
 * - Smooth, straight-sided pill torso (~0.20 wide, matching head proportion)
 * - Continuous curved shoulder arch flowing into slightly tapered rounded arms
 *   with crisp separation along the waist (zero armpit/hip webbing)
 * - Parallel cylindrical legs with a clean vertical gap from crotch to feet
 */
export function localBones(pose: number): Bone[] {
  const out: Bone[] = [];
  function add(
    index: number,
    x: number,
    y: number,
    z: number,
    X: number,
    Y: number,
    Z: number,
    r: number,
  ) {
    out.push({ index, x, y, z, dx: X - x, dy: Y - y, dz: Z - z, r });
  }
  const ground = (rig: Bone[]) => {
    const low = Math.min(...rig.map((b) => Math.min(b.y, b.y + b.dy) - b.r));
    for (const b of rig) b.y -= low;
    return rig;
  };
  const rotX = (rig: Bone[], angle: number, cy = 0.49) => {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    for (const b of rig) {
      const y = b.y - cy;
      b.y = cy + y * c - b.z * s;
      b.z = y * s + b.z * c;
      const dy = b.dy;
      b.dy = dy * c - b.dz * s;
      b.dz = dy * s + b.dz * c;
    }
    return rig;
  };
  const rotZ = (rig: Bone[], angle: number, cy = 0.49) => {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    for (const b of rig) {
      const y = b.y - cy;
      b.y = cy + b.x * s + y * c;
      b.x = b.x * c - y * s;
      const dy = b.dy;
      b.dy = b.dx * s + dy * c;
      b.dx = b.dx * c - dy * s;
    }
    return rig;
  };

  // --- Special whole-body sculptural poses matching the official figurine set ---

  // 2: Uốn cầu (Flat table-bridge arch with head hanging down near floor, top-right official figure!)
  if (pose === 2) {
    add(0, 0, 0.14, -0.33, 0, 0.15, -0.34, 0.108);
    add(1, 0, 0.415, 0.165, 0, 0.44, -0.01, 0.094);
    add(1, 0, 0.44, -0.01, 0, 0.37, -0.17, 0.09);
    for (const s of [-1, 1]) {
      const arm = s < 0 ? 2 : 4,
        leg = arm + 1;
      add(arm, s * 0.135, 0.36, -0.16, s * 0.155, 0.052, -0.23, 0.048);
      add(leg, s * 0.064, 0.395, 0.165, s * 0.068, 0.052, 0.225, 0.052);
    }
    return ground(out);
  }

  // 7: Cuộn tròn (Curled Fetal Ball)
  if (pose === 7) {
    add(0, 0, 0.3, 0.12, 0, 0.31, 0.12, 0.11);
    add(1, 0, 0.15, -0.07, 0, 0.24, 0.02, 0.092);
    for (const s of [-1, 1]) {
      const arm = s < 0 ? 2 : 4,
        leg = arm + 1;
      add(arm, s * 0.165, 0.2, -0.02, s * 0.165, 0.11, 0.13, 0.044);
      add(leg, s * 0.072, 0.11, -0.04, s * 0.082, 0.16, 0.14, 0.048);
      add(leg, s * 0.082, 0.16, 0.14, s * 0.072, 0.048, 0.09, 0.046);
    }
    return ground(out);
  }

  // 16: Gập chữ L (90° forward bend at waist)
  if (pose === 16) {
    const hip = 0.38;
    add(0, 0, hip + 0.06, 0.42, 0, hip + 0.06, 0.435, 0.112);
    add(1, 0, hip + 0.04, 0.02, 0, hip + 0.06, 0.27, 0.086);
    add(1, 0, hip + 0.06, 0.27, 0, hip + 0.06, 0.33, 0.054);
    for (const s of [-1, 1]) {
      const arm = s < 0 ? 2 : 4,
        leg = arm + 1;
      add(arm, s * 0.145, hip + 0.04, 0.24, s * 0.165, 0.11, 0.24, 0.044);
      add(leg, s * 0.068, hip, 0, s * 0.07, 0.048, 0, 0.048);
    }
    return ground(out);
  }

  // 20: Lạy sát sàn (Dogeza — exact bottom-2nd official figure: plump rounded loaf dome, tucked knees, head on floor)
  if (pose === 20) {
    add(0, 0, 0.112, 0.255, 0, 0.122, 0.265, 0.108);
    add(1, 0, 0.245, -0.105, 0, 0.345, 0.015, 0.108);
    add(1, 0, 0.345, 0.015, 0, 0.225, 0.14, 0.098);
    for (const s of [-1, 1]) {
      const arm = s < 0 ? 2 : 4,
        leg = arm + 1;
      // Plump forearms planted snugly beneath chest supporting the bow
      add(arm, s * 0.135, 0.23, 0.115, s * 0.148, 0.05, 0.105, 0.048);
      // Folded chunky legs tucked tightly under the rounded back
      add(leg, s * 0.066, 0.21, -0.105, s * 0.07, 0.056, -0.015, 0.054);
      add(leg, s * 0.07, 0.056, -0.015, s * 0.066, 0.052, -0.175, 0.052);
    }
    return ground(out);
  }

  // 21: Plank thấp (horizontal low plank on forearms & toes)
  if (pose === 21) {
    add(0, 0, 0.22, -0.36, 0, 0.225, -0.37, 0.11);
    add(1, 0, 0.19, 0.02, 0, 0.21, -0.22, 0.086);
    for (const s of [-1, 1]) {
      const arm = s < 0 ? 2 : 4,
        leg = arm + 1;
      add(arm, s * 0.14, 0.19, -0.2, s * 0.155, 0.052, -0.2, 0.044);
      add(arm, s * 0.155, 0.052, -0.2, s * 0.14, 0.046, -0.35, 0.042);
      add(leg, s * 0.068, 0.17, 0.04, s * 0.072, 0.048, 0.37, 0.048);
    }
    return ground(out);
  }

  // --- Standard upright / seated / reoriented poses ---
  const hip =
    pose === 14 || pose === 23
      ? 0.092
      : pose === 15
        ? 0.105
        : pose === 11
          ? 0.225
          : pose === 12
            ? 0.335
            : 0.378;
  const tilt = pose === 4 ? 0.105 : 0;

  // Official porcelain figurine proportions (matching reference photo):
  // Smooth round sphere head (r=0.107) nestled low onto plush straight-sided torso
  add(0, tilt * 1.4, hip + 0.504, 0, tilt * 1.4, hip + 0.514, 0, 0.107);
  add(1, tilt * 0.95, hip + 0.34, 0, tilt * 1.32, hip + 0.41, 0, 0.052);
  // Central torso spine (height = 0.24 + 2*0.078; width = 0.236 flush with outer legs)
  add(1, 0, hip + 0.055, 0, tilt * 0.9, hip + 0.295, 0, 0.08);

  for (const sign of [-1, 1]) {
    // Straight side shapers so outer torso edge (~0.118) aligns seamlessly with outer leg edge!
    add(1, sign * 0.044, hip + 0.055, 0, tilt + sign * 0.044, hip + 0.295, 0, 0.07);
    const arm = sign < 0 ? 2 : 4,
      leg = arm + 1;
    const sx = tilt + sign * 0.096;
    const sy = hip + 0.312;

    function reach(x: number, y: number, z = 0) {
      add(arm, sx, sy, 0, x, hip + y, z, 0.046);
    }
    function hang(x: number, y: number, z = 0) {
      // Smooth curved shoulder arc flowing directly from upper torso down into
      // plump cylindrical arms with a crisp razor-sharp slit beside the waist!
      const capX = tilt + sign * 0.168;
      const capY = sy - 0.016;
      add(arm, sx, sy, 0, capX, capY, 0, 0.045);
      add(arm, capX, capY, 0, x, hip + y, z, 0.045);
    }
    function bend(
      elbow: [number, number, number],
      hand: [number, number, number],
    ) {
      add(arm, sx, sy, 0, ...elbow, 0.046);
      add(arm, ...elbow, ...hand, 0.045);
    }

    if (pose === 1 && sign === 1) {
      // Nằm chống đầu (exact bottom-3rd official figure):
      // Note rotZ(-PI/2) maps +X -> DOWN (floor) and -X -> UP!
      // So sign=+1 is the BOTTOM arm propped on the floor cradling the head!
      bend([0.168, hip + 0.46, 0], [0.068, hip + 0.515, 0]);
    } else if (pose === 1 && sign === -1) {
      // Top arm resting snugly flat along the upper hip/waist
      hang(-0.172, -0.02, 0);
    } else if (pose === 3) {
      // Giơ tay chữ U (exact top-left official figure: crisp symmetrical 90° goalpost arms!)
      bend([sign * 0.258, hip + 0.326, 0], [sign * 0.258, hip + 0.505, 0]);
    } else if (pose === 6 || pose === 5 || pose === 22) {
      // Đứng nghiêm / Nằm ngửa / Nằm nghiêng: straight neat arms with crisp waist separation
      hang(sign * 0.172, -0.018, 0);
    } else if (pose === 8) {
      // Nằm sấp: arms curve smoothly outward past the round head
      bend([sign * 0.22, hip + 0.43, 0], [sign * 0.235, hip + 0.62, 0]);
    } else if (pose === 17) {
      // Cột thẳng ép tay / Ôm đầu (exact top-2nd official figure: graceful oval arch meeting above head!)
      bend([sign * 0.24, hip + 0.524, 0], [sign * 0.054, hip + 0.712, 0]);
    } else if (pose === 9 || pose === 13) {
      // T-Pose / Nằm dang tay
      reach(sign * 0.41, 0.318, 0);
    } else if (pose === 10) {
      // Trồng cây chuối: arms curve cleanly past head (become floor supports after 180° flip)
      bend([sign * 0.22, hip + 0.43, 0], [sign * 0.235, hip + 0.63, 0]);
    } else if (pose === 11) {
      // Quỳ gối
      hang(sign * 0.172, 0.02, 0.11);
    } else if (pose === 12) {
      // Ngôi sao chữ X (exact top-3rd official figure: crisp kink-free V-arms!)
      reach(sign * 0.37, 0.455, 0);
    } else if (pose === 14) {
      // Ngồi ngả lưng (exact bottom-right official figure: arms sweeping smoothly back to prop behind hips)
      hang(sign * 0.172, -0.036, -0.095);
    } else if (pose === 15) {
      // Ôm gối co tròn
      bend([sign * 0.185, hip + 0.16, 0.11], [sign * 0.095, hip + 0.18, 0.2]);
    } else if (pose === 18) {
      // Chống nạnh (Akimbo)
      bend([sign * 0.26, hip + 0.185, 0], [sign * 0.145, hip + 0.07, 0]);
    } else if (pose === 19 && sign === 1) {
      // Vẫy một tay
      bend([0.22, hip + 0.43, 0], [0.245, hip + 0.61, 0]);
    } else if (pose === 23) {
      // Ngồi khoanh chân (Agura)
      bend([sign * 0.185, hip + 0.13, 0.05], [sign * 0.135, hip + 0.06, 0.18]);
    } else if (pose === 24) {
      // Đứng một chân: arms out slightly for balance
      reach(sign * 0.35, 0.16, 0);
    } else {
      // Default standing / lean (exact bottom-left official figurine: arms hang just past crotch with subtle A-slope!)
      hang(tilt * 0.65 + sign * (pose === 4 ? 0.225 : 0.184), -0.032, 0);
    }

    function fold(
      knee: [number, number, number],
      foot: [number, number, number],
    ) {
      add(leg, sign * 0.061, hip + 0.04, 0, ...knee, 0.05);
      add(leg, ...knee, ...foot, 0.05);
    }

    if (pose === 12 || pose === 13) {
      // Wide X-star legs (exact top-3rd official figure!)
      add(leg, sign * 0.061, hip + 0.04, 0, sign * 0.245, 0.05, 0, 0.05);
    } else if (pose === 11) {
      fold([sign * 0.064, 0.05, 0.02], [sign * 0.072, 0.05, -0.18]);
    } else if (pose === 14) {
      // Straight side-by-side seated legs (exact bottom-right official figure!)
      add(leg, sign * 0.061, 0.056, 0, sign * 0.061, 0.052, 0.375, 0.05);
    } else if (pose === 15) {
      fold([sign * 0.088, 0.25, 0.16], [sign * 0.072, 0.05, 0.2]);
    } else if (pose === 23) {
      fold([sign * 0.23, 0.056, 0.13], [-sign * 0.01, 0.05, 0.2]);
    } else if (pose === 24 && sign === 1) {
      fold([0.21, 0.26, 0.06], [0.1, 0.16, 0]);
    } else {
      // Parallel straight figurine legs aligned flush with outer torso
      // with a crisp narrow vertical slot between left and right legs!
      add(leg, sign * 0.061, hip + 0.04, 0, sign * 0.061, 0.05, 0, 0.05);
    }
  }

  // Whole-body reorientation for lying / upside-down poses
  if (pose === 1 || pose === 22) rotZ(out, -Math.PI / 2);
  else if (pose === 5 || pose === 13) rotX(out, -Math.PI / 2);
  else if (pose === 8) rotX(out, Math.PI / 2);
  else if (pose === 10) rotZ(out, Math.PI);
  return ground(out);
}

const rigs = poses.map((_, i) => localBones(i));

export function poseCenter(pose: number, scale = 1) {
  const rig = rigs[pose] ?? rigs[0];
  return (
    (Math.max(...rig.map((b) => Math.max(b.y, b.y + b.dy) + b.r)) *
      dollScale *
      scale) /
    2
  );
}

export function bones(p: Body): Bone[] {
  const sScale = bodyScale(p);
  const c = Math.cos((p.turn * Math.PI) / 2) * sScale,
    s = Math.sin((p.turn * Math.PI) / 2) * sScale;
  return (rigs[activePose(p)] ?? rigs[0]).map((b) => ({
    index: b.index,
    r: b.r * sScale,
    x: p.x + b.x * c + b.z * s,
    y: (p.y ?? 0) + b.y * sScale,
    z: p.z + b.z * c - b.x * s,
    dx: b.dx * c + b.dz * s,
    dy: b.dy * sScale,
    dz: b.dz * c - b.dx * s,
  }));
}

export function distance(b: Bone, x: number, y: number, z: number) {
  const a = x - b.x,
    c = y - b.y,
    d = z - b.z;
  const lenSq = b.dx * b.dx + b.dy * b.dy + b.dz * b.dz;
  const t =
    lenSq < 1e-10
      ? 0
      : Math.min(1, Math.max(0, (a * b.dx + c * b.dy + d * b.dz) / lenSq));
  return (
    Math.sqrt((a - t * b.dx) ** 2 + (c - t * b.dy) ** 2 + (d - t * b.dz) ** 2) -
    b.r
  );
}

export function surface(
  rig: Bone[],
  x: number,
  y: number,
  z: number,
  scale = dollScale,
) {
  // Crisp analytical union matching our Three.js porcelain primitives:
  // smooth within the torso & within each multi-segment limb, crisp Math.min
  // between separate limbs and torso (zero wax webbing in armpits or thighs).
  let head = Infinity;
  let torso = Infinity;
  let leftArm = Infinity;
  let leftLeg = Infinity;
  let rightArm = Infinity;
  let rightLeg = Infinity;
  let neck = Infinity;

  const kTorso = 0.018 * scale;
  const kLimb = 0.016 * scale;
  const kHead = 0.01 * scale;

  for (const b of rig) {
    const d = distance(b, x, y, z);
    if (b.index === 0) {
      head = Math.min(head, d);
    } else if (b.index === 1) {
      if (neck === Infinity) neck = d;
      torso = smoothUnion(torso, d, kTorso);
    } else if (b.index === 2) {
      leftArm = smoothUnion(leftArm, d, kLimb);
    } else if (b.index === 3) {
      leftLeg = smoothUnion(leftLeg, d, kLimb);
    } else if (b.index === 4) {
      rightArm = smoothUnion(rightArm, d, kLimb);
    } else if (b.index === 5) {
      rightLeg = smoothUnion(rightLeg, d, kLimb);
    }
  }

  const headNeck =
    head < Infinity && neck < Infinity
      ? smoothUnion(head, neck, kHead)
      : head;

  return Math.min(headNeck, torso, leftArm, rightArm, leftLeg, rightLeg);
}

function smoothUnion(a: number, d: number, k: number) {
  if (!Number.isFinite(a)) return d;
  const blend = Math.max(k - Math.abs(a - d), 0);
  return Math.min(a, d) - (blend * blend) / (4 * k);
}

export function parts(p: Body): Box[] {
  const sScale = bodyScale(p);
  const floorY = p.y ?? 0;
  const out: Box[] = [];
  for (const b of bones(p)) {
    // Match the Catmull-Clark subdivided porcelain skin (torso/limbs sit ~1.3 cm wider
    // than raw bone radii) while keeping feet bottoms clamped to floorY.
    const r = b.r + (b.index === 0 ? 0.004 : 0.013) * sScale;
    const len = Math.hypot(b.dx, b.dy, b.dz);
    const axesMoved =
      Number(Math.abs(b.dx) > 0.02) +
      Number(Math.abs(b.dy) > 0.02) +
      Number(Math.abs(b.dz) > 0.02);
    // Subdivide diagonal/rotated bones so tilted limbs & lying poses hug the exact skin
    // instead of creating oversized square AABB corners that float on ledges or leave air gaps.
    const segs =
      axesMoved >= 2 && len > r * 1.4
        ? Math.min(5, Math.max(2, Math.ceil(len / (r * 1.5))))
        : 1;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs;
      const t1 = (i + 1) / segs;
      const x0 = b.x + b.dx * t0;
      const y0 = b.y + b.dy * t0;
      const z0 = b.z + b.dz * t0;
      const sx = b.dx * (t1 - t0);
      const sy = b.dy * (t1 - t0);
      const sz = b.dz * (t1 - t0);
      const minY = Math.max(floorY, Math.min(y0, y0 + sy) - r);
      const maxY = Math.max(y0, y0 + sy) + r;
      out.push({
        x: x0 + sx / 2,
        y: (minY + maxY) / 2,
        z: z0 + sz / 2,
        w: Math.abs(sx) + 2 * r,
        h: Math.max(0.02, maxY - minY),
        d: Math.abs(sz) + 2 * r,
        color: 0,
      });
    }
  }
  return out;
}

export function fits(p: Body, others: Body[]) {
  const blocks = world(p.mapId).nearby(p.x, p.z);
  const obstacles = others.filter((o) => o !== p).flatMap(parts);
  return parts(p).every(
    (b) =>
      !blocks.some((other) => other.y > 0 && overlap(b, other)) &&
      !obstacles.some((other) => overlap(b, other)),
  );
}
