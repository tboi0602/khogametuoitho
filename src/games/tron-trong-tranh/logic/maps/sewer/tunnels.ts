import type { Builder, Paint } from "../builder";

/** Giant corrugated-green vertical sewer pipes: [x, z, radius]. */
export const greenPipes: ReadonlyArray<[number, number, number]> = [
  [-13.5, -11.4, 0.72],
  [13.5, -11.4, 0.72],
  [-4.2, -11.8, 0.68],
  [5.4, 16.4, 0.78],
  [-6.8, 18.6, 0.78],
];

/** Wooden shipping pallet stack spots: [x, z, tiers]. */
export const pallets: ReadonlyArray<[number, number, number]> = [
  [-9.8, -10.8, 3],
  [-9.8, -12.6, 2],
  [-11.8, 3.6, 3],
  [9.6, 3.8, 2],
  [-2.8, 12.2, 2],
  [8.4, 12.2, 3],
  [-12.6, 17.5, 2],
];

/** Teal-strapped bundles of dark grey steel pipes (matching orig-sewer.jpg bottom-right!). */
export const pipeBundles: ReadonlyArray<[number, number, number]> = [
  [-14.2, -1.2, 0],
  [-14.2, -1.2, 0.92],
  [14.2, -1.2, 0],
  [14.2, -1.2, 0.92],
  [-13.8, 14.8, 0],
];

/** Bright orange traffic cone positions: [x, z]. */
export const cones: ReadonlyArray<[number, number]> = [
  [-7.2, 3.4],
  [7.4, 3.4],
  [-2.6, 4.4],
  [2.8, 11.4],
  [13.8, 11.8],
];

const brick: Paint = { color: 0xffffff, finish: "sewer_brick" };
const concrete: Paint = { color: 0x6f756e, finish: "concrete_raw" };
const rustyPipe: Paint = { color: 0x6e472c, finish: "metal", shape: "pipe" };
const greenPipePaint: Paint = { color: 0x268238, finish: "metal", shape: "column" };
const steel: Paint = { color: 0x3b4448, finish: "metal" };
const woodPlank: Paint = { color: 0x9c7b52, finish: "wood" };
const burlap: Paint = { color: 0xa69878, finish: "fabric", shape: "sack" };
const blueDrum: Paint = { color: 0x204d9c, finish: "metal", shape: "barrel" };
const greenCage: Paint = { color: 0x2f8842, finish: "metal" };
const gap = (at: number) => ({ at, width: 3.4, top: 3.4 });

/**
 * North Vaulted Pipe Tunnel (z = -15..-5) & Central Junction (z = -5..3):
 * - Brick tunnel chambers with giant corrugated-green & rusty-brown pipes
 * - Wooden plank makeshift shack in the northwest alcove
 * - Iconic burlap sandbag barricades & teal-strapped steel pipe bundles
 * - Stacked pallets, blue plastic drums, green wire cages, cardboard boxes & barrels
 */
export function buildSewerTunnels(b: Builder, height: number) {
  const { block, wallX, wallZ, table } = b;

  // --- 1. North Brick Tunnel Wall & Cross-Junction Dividers ---
  // Cross-wall at z = 2.6 separating Junction from Muddy Canal (3 arched portals at x = -11, 0, 12)
  wallX(
    2.6,
    -18,
    18,
    height,
    { upper: brick, lower: concrete, dado: 1.05 },
    [-11, 0, 12].map(gap),
  );
  // Wing tunnel dividers at x = ±8.5 inside Junction (wide arched side passages)
  for (const s of [-1, 1]) {
    wallZ(s * 8.5, -5, 2.6, height, brick, [{ at: -1.4, width: 3.2, top: 3.4 }]);
  }

  // --- 2. Giant Corrugated Green Vertical Drain Columns & Horizontal Rusty Pipes ---
  for (const [x, z, r] of greenPipes.slice(0, 3)) {
    block(x, z, r * 2, r * 2, height, greenPipePaint);
  }
  // Overhead & low-slung rusty brown horizontal sewer pipes mounted flush on outer brick walls
  for (const x of [-17.5, 17.5]) {
    for (const y of [0.45, 1.55, 3.6]) {
      block(x, -9.2, 0.96, 11.4, 0.96, rustyPipe, y);
    }
  }
  block(-10.5, -14.0, 9.5, 1.55, 1.55, rustyPipe, 0.55);
  block(10.5, -14.0, 9.5, 1.55, 1.55, rustyPipe, 0.55);
  // Curved overhead north-tunnel rusty pipe elbow collision hull (visual tube in architecture.ts)
  const pipeHull: Paint = { color: 0, finish: "boundary" };
  const pipeCol: Paint = { color: 0, finish: "boundary", shape: "column" };
  block(1.2, -10.8, 1.12, 1.12, 2.4, pipeCol);
  block(0.55, -10.95, 1.35, 1.14, 1.15, pipeHull, 2.05);
  block(-0.55, -11.3, 1.5, 1.16, 1.2, pipeHull, 3.05);
  block(-1.5, -13.0, 1.14, 3.2, 1.2, pipeHull, 3.9);
  // Solid climbable traffic cone collision hulls (visual cones in graffiti.ts)
  for (const [cx, cz] of cones) {
    block(cx, cz, 0.38, 0.38, 0.6, pipeCol);
  }

  // --- 3. Makeshift Wooden Plank Shack in North-East Tunnel Alcove ---
  // Crawlable plank shelter with gaps to tuck inside or paint brown against the planks!
  table(8.8, -10.8, 3.8, 2.6, 2.25, woodPlank);
  wallZ(10.7, -12.1, -9.5, 2.25, woodPlank, [], 0.14);
  wallX(-12.1, 6.9, 10.7, 2.25, woodPlank, [], 0.14);
  block(8.4, -10.8, 0.85, 0.85, 1.05, { color: 0xffffff, model: "mansion/barrel" });
  block(9.7, -10.3, 0.88, 0.88, 0.72, { color: 0xffffff, model: "mansion/cardboard_box" });

  // --- 4. Stacked Wooden Shipping Pallets (climbable cover!) ---
  for (const [px, pz, tiers] of pallets) {
    block(px, pz, 1.85, 1.45, tiers * 0.24, woodPlank);
  }

  // --- 5. Iconic Teal-Strapped Grey Steel Pipe Bundles (orig-sewer.jpg bottom-right!) ---
  for (const [px, pz, py] of pipeBundles) {
    block(px, pz, 1.65, 3.2, 0.9, steel, py);
  }

  // --- 6. Mounds of Burlap Sandbags (signature Sewer hiding spot!) ---
  const sandbagMounds: Array<[number, number]> = [
    [-11.2, -2.6],
    [-11.2, 0.6],
    [11.2, -2.6],
    [11.2, 0.6],
    [-5.2, 0.8],
    [5.2, 0.8],
  ];
  for (const [mx, mz] of sandbagMounds) {
    for (let layer = 0; layer < 3; layer++) {
      const count = layer === 2 ? 1 : 2;
      for (let i = 0; i < count; i++) {
        const dx = count === 2 ? (i - 0.5) * 0.86 : 0;
        block(mx + dx, mz, 0.84, 1.24, 0.3, burlap, layer * 0.29);
      }
    }
  }

  // --- 7. Blue Drums, Green Wire Cages, Barrels, Cardboard Boxes & Trashbags ---
  for (const [x, z] of [
    [-15.8, -4.0],
    [-14.5, -4.0],
    [15.8, -4.0],
    [14.5, -4.0],
    [11.6, -6.2],
    [-1.4, -12.6],
  ]) {
    block(x, z, 0.82, 0.82, 1.18, blueDrum);
  }
  // Green industrial wire storage crates (detail mesh rendered in graffiti.ts)
  for (const [x, z] of [
    [-16.2, 1.2],
    [16.2, 1.2],
  ]) {
    block(x, z, 1.25, 1.1, 1.12, greenCage);
  }
  // Clustered cardboard boxes, rusty barrels, propane tanks & black trashbags
  for (const [x, z] of [
    [-6.2, -10.4],
    [2.6, -12.4],
    [6.4, -2.2],
    [-6.4, -2.2],
  ]) {
    block(x, z, 0.88, 0.88, 0.72, { color: 0xffffff, model: "mansion/cardboard_box" });
  }
  block(-6.2, -10.4, 0.72, 0.72, 0.6, { color: 0xffffff, model: "mansion/cardboard_box" }, 0.72);
  block(4.8, -11.4, 0.85, 0.85, 1.05, { color: 0xffffff, model: "mansion/barrel" });
  block(-15.4, -13.2, 0.44, 0.44, 0.82, { color: 0xc2c8cc, model: "mansion/propane_tank" });
  block(15.4, -13.2, 0.76, 0.76, 0.72, { color: 0xffffff, model: "mansion/trashbag" });
  block(-7.4, -6.6, 0.74, 0.74, 0.68, { color: 0xffffff, model: "mansion/trashbag" });
}
