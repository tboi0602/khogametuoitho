import type { Builder, Paint } from "../builder";

/** White fluted Roman columns framing fake sky windows (orig-backrooms.jpg!). */
export const romanColumns: ReadonlyArray<[number, number]> = [
  [-5.6, -15.2],
  [-2.6, -15.2],
  [2.6, -15.2],
  [5.6, -15.2],
  [-8.2, -2.0],
  [7.8, -2.0],
  [-5.2, 1.4],
  [4.8, 1.4],
];

/** Wooden bentwood coat racks (centerpiece of orig-backrooms.jpg!). */
export const coatRacks: ReadonlyArray<[number, number]> = [
  [1.6, -9.8],
  [-11.8, -11.4],
  [-12.2, 2.6],
];

/** Street/road traffic sign piles: [x, z, yaw, kind]. */
export const roadSigns: ReadonlyArray<[number, number, number, "speed" | "parking" | "arrow" | "stop"]> = [
  [-6.8, -8.2, 0.35, "speed"],
  [-6.1, -8.6, -0.25, "parking"],
  [-9.6, -1.6, 0.4, "arrow"],
  [-10.2, -1.0, -0.3, "stop"],
  [6.4, 2.2, -0.35, "speed"],
  [7.0, 2.6, 0.25, "arrow"],
];

/** Soda vending machines inside Level 0: [x, z]. */
export const vending: ReadonlyArray<[number, number]> = [
  [-14.8, -14.8],
  [8.6, -14.8],
  [-14.8, 4.6],
];

const wallYellow: Paint = { color: 0xffffff, finish: "backrooms_wall" };
const orangeCap: Paint = { color: 0xa8561e, finish: "wood" };
const romanWhite: Paint = { color: 0xf7f6f0, finish: "plaster" };
const sofaBlue: Paint = { color: 0x223b6e, finish: "fabric" };
const sofaFrame: Paint = { color: 0x182644, finish: "wood" };
const washerRed: Paint = { color: 0xc22b2e, finish: "metal" };
const greyMetal: Paint = { color: 0x4f5f66, finish: "metal" };
const darkScreen: Paint = { color: 0x182830, finish: "metal" };
const gap = (at: number, width = 2.6) => ({ at, width, top: 2.85 });

/**
 * Level 0 Main Liminal Hall (x = -16..11.5, z = -16..6):
 * - Damp yellowed wallpaper maze + iconic half-height orange-wood-capped partitions
 * - White Roman columns framing fake blue-sky arched windows
 * - Warm pine wooden drawer cabinets + bentwood coat racks (exact orig-backrooms.jpg!)
 * - Chaotically stacked dark wooden dining chairs (3-4 tiers high!)
 * - Road sign clusters, dark blue crawlable sofa, red washing machine & soda vending machines
 */
export function buildLevelZero(b: Builder, height: number) {
  const { block, wallX, wallZ, table } = b;

  // --- 1. Iconic Half-Height Yellow Partition Walls With Orange-Wood Cap Trim ---
  const halfWallX = (z: number, x0: number, x1: number) => {
    const cx = (x0 + x1) / 2;
    const w = x1 - x0;
    block(cx, z, w, 0.26, 1.28, wallYellow);
    block(cx, z, w + 0.08, 0.34, 0.08, orangeCap, 1.28);
  };
  const halfWallZ = (x: number, z0: number, z1: number) => {
    const cz = (z0 + z1) / 2;
    const d = z1 - z0;
    block(x, cz, 0.26, d, 1.28, wallYellow);
    block(x, cz, 0.34, d + 0.08, 0.08, orangeCap, 1.28);
  };
  // Right foreground partition & asymmetric liminal office dividers (exact orig-backrooms.jpg!)
  halfWallZ(4.2, -10.8, -6.2);
  halfWallX(-10.8, -1.6, 4.2);
  halfWallZ(-6.6, -2.4, 2.2);
  halfWallX(1.6, 5.2, 9.4);

  // --- 2. Full-Height Yellowed Maze Partitions & Wide Sightline Portals ---
  wallZ(-9.2, -16, 6, height, wallYellow, [gap(-12.2), gap(-6.4), gap(2.4)]);
  wallX(-5.2, -16, -9.2, height, wallYellow, [gap(-12.6)]);
  wallZ(8.2, -16, -6.4, height, wallYellow, [gap(-11.4)]);
  wallX(-0.6, 6.2, 11.5, height, wallYellow, [gap(8.8)]);

  // --- 3. White Fluted Roman Columns (framing fake windows & central hall) ---
  for (const [cx, cz] of romanColumns) {
    block(cx, cz, 0.56, 0.56, height - 0.36, { ...romanWhite, shape: "column" }, 0.18);
    block(cx, cz, 0.72, 0.72, 0.18, romanWhite, 0);
    block(cx, cz, 0.72, 0.72, 0.18, romanWhite, height - 0.18);
  }

  // --- 4. Warm Pine Drawer Cabinets (twin set behind coat rack — orig-backrooms.jpg!) ---
  block(-0.4, -10.2, 1.45, 0.82, 1.15, {
    color: 0xffffff,
    model: "mansion/drawer_cabinet",
  });
  block(1.15, -10.2, 1.45, 0.82, 1.15, {
    color: 0xffffff,
    model: "mansion/drawer_cabinet",
  });
  block(-14.6, -8.8, 0.82, 1.55, 1.15, {
    color: 0xffffff,
    model: "mansion/drawer_cabinet",
    yaw: Math.PI / 2,
  });
  block(6.8, -14.8, 1.55, 0.82, 1.15, {
    color: 0xffffff,
    model: "mansion/drawer_cabinet",
  });

  // --- 5. Grounded Liminal Dining Chairs & Cardboard Box Stacks (axis-aligned for 1:1 flush bounds!) ---
  const chairClusters: Array<[number, number, number, boolean]> = [
    [-4.6, -7.8, 0, true],
    [-11.8, -7.4, Math.PI / 2, true],
    [2.4, 2.8, Math.PI, true],
    [9.4, -4.4, -Math.PI / 2, false],
  ];
  for (const [cx, cz, yaw, hasCrateStack] of chairClusters) {
    // Primary grounded dining chair (axis-aligned yaw so visual mesh fills collision bounds 1:1)
    block(cx, cz, 0.5, 0.62, 0.96, {
      color: 0xffffff,
      model: "mansion/dining_chair",
      yaw,
    });
    if (hasCrateStack) {
      // Sturdy two-tier cardboard crate stack beside the chair (zero dangling/floating chair legs!)
      block(cx + 0.74, cz, 0.78, 0.78, 0.64, {
        color: 0xffffff,
        model: "mansion/cardboard_box",
      });
      block(cx + 0.74, cz, 0.62, 0.62, 0.52, {
        color: 0xffffff,
        model: "mansion/cardboard_box",
      }, 0.64);
    }
  }

  // --- 6. Dark Royal-Blue Crawlable Sofa, Bright Red Washing Machine & Liminal Props ---
  // Crawlable dark blue sofa tucked in west-central lounge
  table(-12.6, -1.6, 2.6, 1.04, 0.52, sofaFrame);
  block(-12.6, -1.6, 2.64, 1.02, 0.22, { ...sofaBlue, shape: "sack" }, 0.52);
  block(-12.6, -2.02, 2.66, 0.24, 0.84, { ...sofaBlue, shape: "sack" }, 0.6);

  // Surreal lone Bright Red Front-Load Washing Machine against yellow wall!
  block(7.2, -9.2, 0.86, 0.82, 1.04, washerRed);
  block(7.2, -8.78, 0.52, 0.06, 0.52, { ...darkScreen, shape: "column" }, 0.32);

  // Soda Vending Machines
  for (const [vx, vz] of vending) {
    block(vx, vz, 1.48, 0.92, 2.38, greyMetal);
    block(vx, vz + 0.47, 1.08, 0.06, 1.38, darkScreen, 0.66);
    block(vx, vz + 0.47, 0.98, 0.08, 0.24, darkScreen, 0.16);
  }

  // Scattered cardboard boxes, armchair, ladder & broom for quirky liminal hiding spots
  block(-13.8, -11.4, 0.92, 0.92, 0.78, { color: 0xffffff, model: "mansion/cardboard_box" });
  block(-13.8, -11.4, 0.76, 0.76, 0.64, { color: 0xffffff, model: "mansion/cardboard_box" }, 0.78);
  block(9.8, 3.6, 1.05, 1.05, 1.0, {
    color: 0xffffff,
    model: "mansion/armchair",
    yaw: -Math.PI / 2,
  });
  block(-14.6, 1.4, 0.62, 0.42, 2.5, { color: 0xffffff, model: "mansion/ladder" });
  block(-3.2, -14.8, 0.72, 0.72, 1.35, { color: 0xffffff, model: "mansion/vase" });
  block(10.4, -12.6, 0.9, 0.9, 0.74, { color: 0xffffff, model: "mansion/cardboard_box" });
  // Tight multi-tier hulls for bentwood coat racks, street sign posts & leaning bike wheel
  const decorHull: Paint = { color: 0, finish: "boundary", shape: "column" };
  const signPlate: Paint = { color: 0, finish: "boundary" };
  for (const [rx, rz] of coatRacks) {
    block(rx, rz, 0.56, 0.56, 0.34, decorHull);
    block(rx, rz, 0.12, 0.12, 1.32, decorHull, 0.34);
    block(rx, rz, 0.36, 0.36, 0.08, decorHull, 0.62);
    block(rx, rz, 0.48, 0.48, 0.28, decorHull, 1.66);
  }
  for (const [sx, sz, yaw] of roadSigns) {
    // Slim steel pole (y = 0..1.16) + tight yaw-oriented sign plate (y = 1.16..1.80)
    block(sx, sz, 0.08, 0.08, 1.16, decorHull);
    const c = Math.abs(Math.cos(yaw));
    const s = Math.abs(Math.sin(yaw));
    block(sx, sz, 0.62 * c + 0.08 * s, 0.62 * s + 0.08 * c, 0.64, signPlate, 1.16);
  }
  block(3.92, -8.2, 0.24, 0.86, 0.86, signPlate);
}
