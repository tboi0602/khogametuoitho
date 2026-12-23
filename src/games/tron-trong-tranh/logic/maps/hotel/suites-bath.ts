import type { Builder, Paint } from "../builder";

/** Center X coordinates of the 3 Blue-and-White Striped Guest Suites (101, 102, 103). */
export const suites = [-12, -4, 4] as const;

/** Bed-top penguin plushies inside the 3 suites: [x, z, y, yaw, colorHex, scale]. */
export const suitePlushies: ReadonlyArray<[number, number, number, number, number, number]> = [
  [-13.1, 10.6, 1.22, 0.2, 0x1e4fc4, 0.92],
  [-5.1, 10.6, 1.22, -0.15, 0xc82626, 0.92],
  [2.9, 10.6, 1.22, 0.25, 0x229e44, 0.92],
];

const hotelBlue: Paint = { color: 0xffffff, finish: "hotel_blue" };
const stripeWall: Paint = { color: 0xd8ecff, finish: "stripes" };
const mahogany: Paint = { color: 0xffffff, finish: "mahogany" };
const parquet: Paint = { color: 0xffffff, finish: "parquet" };
const burgundyTile: Paint = { color: 0x8e2436, finish: "pool_tile" };
const creamPlaster: Paint = { color: 0xf4eee2, finish: "plaster" };
const porcelain: Paint = { color: 0xf7f8fa, finish: "marble" };
const gold: Paint = { color: 0xdfb24c, finish: "brass" };
const sheetWhite: Paint = { color: 0xf6f6f2, finish: "fabric", shape: "sack" };
const quiltBlue: Paint = { color: 0x224c94, finish: "fabric" };
const quiltRed: Paint = { color: 0xa82534, finish: "fabric" };
const wallHall = { upper: hotelBlue, lower: mahogany, dado: 1.15 };
const wallSuite = { upper: stripeWall, lower: mahogany, dado: 1.05 };
const wallBath = { upper: creamPlaster, lower: burgundyTile, dado: 2.4 };
const door = (at: number) => ({ at, width: 2.3, top: 2.95 });

/**
 * South half of Penguin Hotel:
 * - Glossy checkered Corridor (z = 2.5..5.6) with gold door frames & benches
 * - 3 Connected Blue-and-White Striped Guest Suites (101, 102, 103) with crawlable beds & penguin plushies
 * - Southeast Burgundy-Tiled Luxury Hotel Bathroom (soaking tub, vanity, shower & towel rack)
 */
export function buildSuitesAndBath(b: Builder) {
  const { block, wallX, wallZ, table } = b;

  // --- 1. Checkered Corridor Partition Wall (z = 5.6) & Upper Atrium Seal (z = 2.5) ---
  wallX(5.6, -16, 8, 4.3, wallHall, suites.map(door));
  wallX(5.6, 8, 16, 4.3, wallHall, [door(12)]);
  // Ceiling slab over corridor + south wing at y = 4.3
  block(0, 8.75, 32, 12.5, 0.22, mahogany, 4.25);
  // Full-width upper wall at z = 2.5 (y = 4.35..8.0) sealing lobby atrium from south & wing ceilings
  wallX(2.5, -16, 16, 3.65, wallHall, [], 0.2, 4.35);

  // Gold portal door trim on corridor side
  for (const x of [...suites, 12]) {
    for (const s of [-1, 1]) {
      block(x + s * 1.22, 5.48, 0.12, 0.14, 2.95, gold);
    }
    block(x, 5.48, 2.56, 0.14, 0.14, gold, 2.95);
  }
  // Corridor upholstered benches & royal-blue vases
  for (const x of [-8, 0, 8]) {
    table(x, 4.95, 1.8, 0.62, 0.48, mahogany);
    block(x, 4.95, 1.82, 0.62, 0.12, quiltRed, 0.48);
  }
  block(-15.2, 4.1, 0.66, 0.66, 1.25, { color: 0x2048a8, model: "mansion/vase" });
  block(15.2, 4.1, 0.66, 0.66, 1.25, { color: 0x2048a8, model: "mansion/vase" });

  // --- 2. Partition Walls Between Suites (with connecting side doors for chase loops!) ---
  wallZ(-8, 5.6, 15, 4.3, wallSuite, [{ at: 7.4, width: 1.9, top: 2.7 }]);
  wallZ(0, 5.6, 15, 4.3, wallSuite, [{ at: 7.4, width: 1.9, top: 2.7 }]);
  wallZ(8, 5.6, 15, 4.3, wallBath);

  // --- 3. 3 Blue-and-White Striped Penguin Guest Suites (101, 102, 103) ---
  // Warm herringbone parquet floor across all 3 suites flush at y = 0.000
  block(-4, 10.3, 23.8, 9.2, 0.04, parquet, -0.04);

  for (const [idx, cx] of suites.entries()) {
    // Striped bedroom back-wall panel accent
    block(cx, 14.84, 7.6, 0.08, 3.1, stripeWall, 1.05);
    // Crawlable double hotel bed (leg clearance 0.78 m -> crawl right under!)
    const bx = cx - 1.1;
    const bz = 11.4;
    table(bx, bz, 2.7, 3.6, 0.78, mahogany);
    block(bx, bz, 2.76, 3.64, 0.3, sheetWhite, 0.78);
    block(bx, bz + 0.45, 2.8, 2.45, 0.14, idx === 1 ? quiltRed : quiltBlue, 1.08);
    // Headboard against south wall + fluffy white pillows
    block(bx, 13.38, 2.85, 0.18, 1.48, mahogany, 0.35);
    for (const dx of [-0.66, 0.66]) {
      block(bx + dx, 12.78, 1.02, 0.56, 0.24, sheetWhite, 1.08);
    }
    // Nightstand + drawer cabinet + vintage suitcase + plush armchair
    block(bx + 1.95, 13.0, 0.72, 0.65, 0.68, mahogany);
    block(cx + 2.85, 11.2, 0.95, 1.65, 1.15, {
      color: 0xffffff,
      model: "mansion/drawer_cabinet",
      yaw: -Math.PI / 2,
    });
    block(cx + 2.6, 13.4, 0.72, 0.56, 0.76, {
      color: 0xffffff,
      model: "mansion/suitcase",
      yaw: -0.4,
    });
    block(cx + 2.4, 8.6, 1.05, 1.05, 1.0, {
      color: 0xffffff,
      model: "mansion/armchair",
      yaw: -Math.PI / 2 - 0.2,
    });
  }
  // Solid climbable collision hulls for bed-top penguin plushies (visual meshes in penguins.ts)
  for (const [px, pz, py, , , scale] of suitePlushies) {
    block(px, pz, 0.58 * scale, 0.56 * scale, 0.86 * scale, {
      color: 0,
      finish: "boundary",
      shape: "column",
    }, py);
  }

  // --- 4. Southeast Burgundy-Tiled Luxury Hotel Bathroom (x = 8..16, z = 5.6..15) ---
  // Glossy burgundy tiled floor flush at exact y = 0.000
  block(12, 10.3, 7.8, 9.2, 0.04, burgundyTile, -0.04);
  // Burgundy tile lining on inner south & east perimeter walls
  block(12, 14.84, 7.8, 0.1, 2.45, burgundyTile);
  block(15.84, 10.3, 0.1, 9.2, 2.45, burgundyTile);

  // White porcelain soaking bathtub (hollow inside so players can literally lie inside the tub!)
  const tx = 13.6,
    tz = 13.5;
  block(tx, tz, 2.45, 1.25, 0.14, porcelain); // tub floor
  block(tx, tz - 0.56, 2.45, 0.14, 0.66, porcelain, 0.14); // north rim
  block(tx, tz + 0.56, 2.45, 0.14, 0.66, porcelain, 0.14); // south rim
  block(tx - 1.15, tz, 0.14, 1.25, 0.66, porcelain, 0.14); // west rim
  block(tx + 1.15, tz, 0.14, 1.25, 0.66, porcelain, 0.14); // east rim
  // Frosted glass shower partition collision wall beside tub (visual pane rendered in fixtures.ts)
  block(12.2, 13.5, 0.1, 1.6, 2.15, { color: 0, finish: "boundary" });

  // Double marble vanity sink counter along east wall (crawlable space below!)
  table(15.05, 9.3, 1.05, 3.6, 0.86, mahogany);
  block(15.05, 9.3, 1.12, 3.66, 0.08, porcelain, 0.86);

  // Private burgundy-tiled toilet stall in southwest bath corner
  wallX(11.6, 8.1, 10.4, 2.25, burgundyTile, [], 0.12);
  block(9.05, 13.4, 0.58, 0.72, 0.44, porcelain);
  block(9.05, 13.85, 0.54, 0.24, 0.52, porcelain, 0.44);

  // Folded red/white/blue hotel towel bench along west bath wall
  table(8.85, 8.8, 0.85, 2.2, 0.54, mahogany);
  block(8.85, 8.2, 0.56, 0.56, 0.34, quiltRed, 0.54);
  block(8.85, 8.8, 0.56, 0.56, 0.38, sheetWhite, 0.54);
  block(8.85, 9.4, 0.56, 0.56, 0.32, quiltBlue, 0.54);
}
