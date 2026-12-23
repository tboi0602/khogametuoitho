import * as T from "three";
import type { Scenery } from "../../scenery";
import { stairX, stairZ, balconyY } from "../../../../../logic/maps/mansion";
import { corridorBalloons } from "../../../../../logic/maps/mansion/corridor";

const PARTY_COLORS = [
  0xe63946, // red
  0xffca3a, // yellow
  0x2ec4b6, // cyan
  0x3a86ff, // royal blue
  0x8ac926, // lime
  0xf15bb5, // magenta
  0xff8c42, // orange
];

/**
 * Non-collidable signature dressing across all 8 Mansion rooms:
 * - Banquet Hall: staircase brass nosings, red runner, party tinsel curtains under balcony,
 *   pine garland + rosettes, balcony balloon clusters & overhead bunting.
 * - Green Corridor: overhead party bunting, gold-framed oil paintings (including stairwell),
 *   velvet stanchion rope & clusters of glossy floor balloons.
 * - Upper Red Laundry: twin overhead clotheslines strung with colorful hanging garments &
 *   chrome washer porthole trims.
 * - Blue Parlor: woven Persian rug, white sheer billowing doorway drape & portraits.
 * - Restroom / Kitchen: teal curtain rail, scattered toilet paper rolls, yellow kitchen dish towel
 *   & overhead stainless exhaust duct.
 * - Oak Library / Brick Warehouse: library Persian rug + tilted brass globe meridian,
 *   red overhead sprinkler steel pipes & leaning antique spoked wheel.
 */
export function mansionDecorDetails(room: T.Group, props: Scenery) {
  const { box, add, beam, flag } = props;
  const gold = 0xe5b450;
  const oak = 0x522818;
  const crimson = 0x99182c;

  // --- Helper: string of triangular party bunting between two points ---
  const bunting = (a: [number, number, number], b: [number, number, number], count: number) => {
    const start = new T.Vector3(...a);
    const end = new T.Vector3(...b);
    beam(a, b, 0.008, 0xebe6dc, "fabric");
    for (let i = 0; i < count; i++) {
      const t0 = (i + 0.12) / count;
      const t1 = (i + 0.88) / count;
      const tm = (t0 + t1) * 0.5;
      const p0 = start.clone().lerp(end, t0);
      const p1 = start.clone().lerp(end, t1);
      const pm = start.clone().lerp(end, tm);
      // Slight natural catenary sag + triangular tip hanging down
      const sag = Math.sin(tm * Math.PI) * 0.22;
      p0.y -= Math.sin(t0 * Math.PI) * 0.22;
      p1.y -= Math.sin(t1 * Math.PI) * 0.22;
      pm.y -= sag + 0.34;
      flag(
        [p0.x, p0.y, p0.z],
        [p1.x, p1.y, p1.z],
        [pm.x, pm.y, pm.z],
        PARTY_COLORS[i % PARTY_COLORS.length],
        "fabric",
      );
    }
  };

  // --- Helper: glossy balloon cluster (visual-only spheres for camouflage!) ---
  const balloon = (x: number, y: number, z: number, color: number, r = 0.2) => {
    add(new T.SphereGeometry(r, 12, 10), x, y, z, color, "marble");
  };

  // ==================== 1. BANQUET HALL ====================
  // Brass stair nosings & crimson stair carpet runner along all 18 steps
  for (let i = 0; i < 18; i++) {
    const z = stairZ - (i + 0.5) * 0.3;
    const y = (i + 1) * 0.2;
    box(stairX, y + 0.004, z, 1.55, 0.008, 0.295, crimson, "carpet");
    box(stairX, y + 0.008, z + 0.14, 2.48, 0.018, 0.025, gold, "brass");
  }
  // Ornate woven Persian rugs on Banquet Hall marble floor
  box(1.1, 0.006, -9.4, 7.6, 0.008, 6.2, 0xffffff, "rug");
  box(0.0, 0.006, -2.6, 4.2, 0.008, 3.2, crimson, "carpet");

  // Shimmering non-solid metallic tinsel fringe curtain strips hanging under balcony edges (steam_7!)
  const tinselSpan = (x0: number, z0: number, x1: number, z1: number, strips: number) => {
    for (let i = 0; i <= strips; i++) {
      const t = i / strips;
      const x = x0 + (x1 - x0) * t;
      const z = z0 + (z1 - z0) * t;
      const len = 1.05 + ((i * 7) % 5) * 0.11;
      const col = PARTY_COLORS[i % PARTY_COLORS.length];
      box(x, balconyY - 0.26 - len / 2, z, 0.055, len, 0.015, col, "metal");
    }
  };
  // North balcony tinsel curtain (avoiding staircase landing x: -5.5..-2.9)
  tinselSpan(-2.6, -14.04, 5.4, -14.04, 34);
  // West & East balcony tinsel curtains
  tinselSpan(-5.64, -13.6, -5.64, -6.5, 24);
  tinselSpan(5.64, -13.6, 5.64, -6.5, 24);

  // Green pine garland & festive red/white paper rosettes along balcony rails
  const garland = (a: [number, number, number], b: [number, number, number], rosettes: number) => {
    beam(a, b, 0.075, 0x1e5c2c, "grass");
    for (let i = 0; i < rosettes; i++) {
      const t = (i + 0.5) / rosettes;
      const x = a[0] + (b[0] - a[0]) * t;
      const y = a[1] + (b[1] - a[1]) * t;
      const z = a[2] + (b[2] - a[2]) * t;
      add(
        new T.CylinderGeometry(0.16, 0.16, 0.04, 12).rotateX(Math.PI / 2),
        x,
        y,
        z + 0.07,
        i % 2 === 0 ? 0xd92638 : 0xf4f0e8,
        "fabric",
      );
    }
  };
  garland([-2.6, balconyY + 0.48, -14.02], [5.4, balconyY + 0.48, -14.02], 7);
  garland([-5.62, balconyY + 0.48, -13.6], [-5.62, balconyY + 0.48, -1.6], 7);
  garland([5.62, balconyY + 0.48, -13.6], [5.62, balconyY + 0.48, -6.4], 4);

  // Festive balloon clusters anchored at balcony corners & stair newels
  for (const [bx, by, bz] of [
    [-5.6, balconyY + 1.15, -14.0],
    [5.6, balconyY + 1.15, -14.0],
    [5.6, balconyY + 1.15, -6.2],
    [-2.9, 1.4, stairZ + 0.1],
    [-5.5, 1.4, stairZ + 0.1],
  ]) {
    balloon(bx, by, bz, 0xe63946, 0.2);
    balloon(bx + 0.22, by + 0.18, bz + 0.06, 0xffca3a, 0.19);
    balloon(bx - 0.18, by + 0.26, bz - 0.08, 0x3a86ff, 0.18);
  }

  // Overhead banquet bunting strings
  bunting([-5.6, 5.55, -13.6], [5.6, 5.55, -6.5], 16);
  bunting([5.6, 5.55, -13.6], [-5.6, 5.55, -6.5], 16);

  // ==================== 2. GREEN DAMASK CORRIDOR ====================
  // Overhead crisscross triangular party bunting down the entire corridor (steam_3!)
  bunting([-15.0, 3.25, 0.6], [-4.0, 3.25, 2.8], 14);
  bunting([-4.0, 3.25, 0.2], [6.5, 3.25, 2.9], 14);
  bunting([6.5, 3.25, 0.2], [15.2, 3.25, 2.8], 12);

  // Gold-framed vintage oil paintings mounted along corridor & stairwell walls
  const painting = (x: number, y: number, z: number, w: number, h: number, facing: "z+" | "z-" | "x+" | "x-") => {
    const alongX = facing === "z+" || facing === "z-";
    const s = facing === "z+" || facing === "x+" ? 1 : -1;
    if (alongX) {
      box(x, y, z + s * 0.04, w + 0.18, h + 0.18, 0.07, gold, "brass");
      box(x, y, z + s * 0.08, w, h, 0.03, 0xffffff, "art");
    } else {
      box(x + s * 0.04, y, z, 0.07, h + 0.18, w + 0.18, gold, "brass");
      box(x + s * 0.08, y, z, 0.03, h, w, 0xffffff, "art");
    }
  };
  // Corridor north wall paintings (including large stairwell canvas!)
  painting(-11.8, 2.4, -0.88, 1.5, 1.15, "z+");
  painting(-5.8, 2.1, -0.88, 1.25, 1.0, "z+");
  painting(4.2, 2.1, -0.88, 1.3, 1.05, "z+");
  painting(9.6, 2.1, -0.88, 1.2, 0.95, "z+");
  // Corridor south wall paintings
  painting(-8.2, 2.1, 3.88, 1.35, 1.05, "z-");
  painting(1.8, 2.1, 3.88, 1.3, 1.0, "z-");
  painting(10.5, 2.1, 3.88, 1.25, 0.95, "z-");

  // Velvet rope drooping between the two brass stanchions outside the Library doorway
  const ropePts = [
    [-4.2, 0.96, 2.6],
    [-3.1, 0.72, 2.6],
    [-2.0, 0.64, 2.6],
    [-0.9, 0.72, 2.6],
    [0.2, 0.96, 2.6],
  ];
  for (let i = 0; i < ropePts.length - 1; i++) {
    beam(ropePts[i], ropePts[i + 1], 0.028, crimson, "fabric");
  }

  // Glossy bright floor balloon clusters in Green Corridor (coordinates shared with corridor.ts)
  for (const [bx, by, bz, col] of corridorBalloons) balloon(bx, by, bz, col, 0.21);

  // Dark mahogany archway casings on main corridor portals
  for (const [px, pw, ph] of [
    [0, 3.8, 2.95],
    [12.0, 2.3, 2.65],
  ]) {
    box(px - pw / 2 - 0.1, ph / 2, -1.0, 0.18, ph, 0.32, oak, "wood");
    box(px + pw / 2 + 0.1, ph / 2, -1.0, 0.18, ph, 0.32, oak, "wood");
    box(px, ph + 0.1, -1.0, pw + 0.44, 0.2, 0.36, oak, "wood");
  }

  // ==================== 3. UPPER RED LAUNDRY ====================
  // Twin overhead clotheslines strung across room (y = 5.75 m) with colorful hanging garments (steam_9!)
  const laundryColors = [0xd62828, 0x1d3557, 0xf4a261, 0x2a9d8f, 0xe9c46a, 0x8338ec, 0xf15bb5, 0xf1faee];
  const lineY = 5.75;
  for (const [lineIdx, lz] of [
    [0, 0.55],
    [1, 2.35],
  ] as const) {
    beam([-15.6, lineY, lz], [-2.2, lineY, lz], 0.012, 0xe8e2d5, "fabric");
    for (let i = 0; i < 11; i++) {
      const gx = -14.6 + i * 1.12 + (lineIdx * 0.22);
      if (gx > -2.6) continue;
      const gh = 0.68 + ((i + lineIdx) % 3) * 0.16;
      const gw = 0.52 + ((i * 3) % 2) * 0.18;
      const col = laundryColors[(i + lineIdx * 3) % laundryColors.length];
      box(gx, lineY - gh / 2 - 0.04, lz, gw, gh, 0.028, col, "fabric");
      // Tiny wooden clothespins at the top corners
      box(gx - gw * 0.32, lineY + 0.02, lz, 0.025, 0.09, 0.025, 0xc79558, "wood");
      box(gx + gw * 0.32, lineY + 0.02, lz, 0.025, 0.09, 0.025, 0xc79558, "wood");
    }
  }
  // Chrome drum rings on the 4 front-loading washers
  for (let i = 0; i < 4; i++) {
    const wx = -12.6 + i * 1.15;
    add(new T.TorusGeometry(0.32, 0.032, 8, 20), wx, 3.6 + 0.59, 2.84, 0xd8dfe6, "metal");
  }

  // ==================== 4. BLUE DAMASK PARLOR ====================
  // Woven Persian rug on herringbone parquet floor
  box(11.4, 0.006, -5.8, 4.6, 0.008, 4.8, 0xffffff, "rug");
  // Framed antique portraits flush on east & north blue damask walls
  painting(15.83, 2.4, -7.8, 1.35, 1.05, "x-");
  painting(15.83, 2.4, -4.0, 1.15, 0.9, "x-");
  painting(11.6, 4.6, -15.83, 1.45, 1.05, "z+");
  // Translucent white sheer doorway drape framing the south parlor arch (steam_8!)
  const sheerMat = new T.MeshStandardMaterial({
    color: 0xf7f5f0,
    roughness: 0.9,
    transparent: true,
    opacity: 0.68,
    side: T.DoubleSide,
  });
  for (const sx of [-0.92, 0.92]) {
    const drape = new T.Mesh(new T.BoxGeometry(0.58, 2.55, 0.04), sheerMat);
    drape.position.set(12.0 + sx, 1.32, -1.04);
    drape.rotation.z = sx < 0 ? 0.06 : -0.06;
    room.add(drape);
  }

  // ==================== 5 & 6. RESTROOM & KITCHEN ====================
  // Restroom teal shower/privacy curtain rail & scattered white toilet paper rolls
  beam([-15.8, 2.4, 11.4], [-9.2, 2.4, 11.4], 0.022, 0xcfd6db, "metal");
  box(-15.1, 1.35, 11.4, 1.1, 2.05, 0.03, 0x2d8a82, "fabric");
  for (const [rx, ry, rz] of [
    [-11.2, 0.08, 6.2],
    [-11.0, 0.08, 6.42],
    [-10.1, 0.08, 10.6],
    [-14.2, 0.08, 9.8],
  ]) {
    add(new T.CylinderGeometry(0.075, 0.075, 0.14, 12), rx, ry, rz, 0xf6f6f4, "plaster");
  }

  // Kitchen: yellow dish towel draped off prep bench + overhead stainless exhaust duct
  box(-9.22, 0.72, -5.8, 0.04, 0.44, 0.42, 0xe8bd2e, "fabric");
  box(-10.4, 3.05, -13.6, 2.4, 0.48, 1.25, 0x899299, "metal");
  beam([-10.4, 3.3, -13.6], [-10.4, 3.78, -13.6], 0.24, 0x7b848b, "metal");

  // ==================== 7 & 8. OAK LIBRARY & BRICK WAREHOUSE ====================
  // Library: ornate Persian rug under giant globe + tilted brass meridian ring around globe
  box(-2.0, 0.006, 9.0, 5.4, 0.008, 5.4, 0xffffff, "rug");
  add(
    new T.TorusGeometry(0.68, 0.028, 8, 28).rotateZ(0.38),
    -2.0,
    1.45,
    9.0,
    gold,
    "brass",
  );
  painting(-2.0, 2.55, 13.83, 1.75, 1.2, "z-");

  // Brick Warehouse: bright red overhead fire-sprinkler pipes + dark concrete ceiling I-beams
  for (const pz of [5.4, 9.2, 12.6]) {
    beam([4.2, 4.05, pz], [15.7, 4.05, pz], 0.055, 0xb82422, "metal");
  }
  beam([4.4, 4.05, 5.4], [4.4, 4.05, 12.6], 0.055, 0xb82422, "metal");
  for (const bx of [7.0, 10.0, 13.0]) {
    box(bx, 4.22, 9.0, 0.24, 0.26, 9.8, 0x3b3e42, "metal");
  }
  // Antique giant spoked iron wheel leaning against south brick wall (sb_9!)
  const wheelX = 14.3,
    wheelY = 0.84,
    wheelZ = 13.52;
  add(new T.TorusGeometry(0.82, 0.036, 8, 28), wheelX, wheelY, wheelZ, 0x2a2725, "metal");
  add(new T.CylinderGeometry(0.09, 0.09, 0.14, 12).rotateX(Math.PI / 2), wheelX, wheelY, wheelZ, 0x3a3430, "metal");
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI;
    const dx = Math.cos(a) * 0.8;
    const dy = Math.sin(a) * 0.8;
    beam([wheelX - dx, wheelY - dy, wheelZ], [wheelX + dx, wheelY + dy, wheelZ], 0.014, 0x332e2a, "metal");
  }
}
