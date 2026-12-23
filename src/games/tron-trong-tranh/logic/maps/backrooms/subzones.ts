import type { Builder, Paint } from "../builder";

export const poolArea = { x0: -14.4, x1: 1.8, z0: 8.4, z1: 15.8 };

/** Colorful floating beach balls & pool rings in the Poolrooms: [x, z, r, kind]. */
export const poolToys: ReadonlyArray<[number, number, number, "ball" | "ring"]> = [
  [-11.8, 10.6, 0.42, "ball"],
  [-8.6, 13.8, 0.48, "ring"],
  [-3.8, 10.2, 0.38, "ball"],
  [-1.2, 14.2, 0.46, "ring"],
  [-13.0, 14.4, 0.36, "ball"],
];

/** Blue school desk centers inside the Dark Classroom: [x, z]. */
export const schoolDesks: ReadonlyArray<[number, number]> = [
  [5.4, 9.2],
  [8.4, 9.2],
  [5.4, 11.8],
  [8.4, 11.8],
  [5.4, 14.4],
  [8.4, 14.4],
];

const poolTile: Paint = { color: 0xffffff, finish: "pool_tile" };
const plankBridge: Paint = { color: 0xb6844c, finish: "wood" };
const slideBlue: Paint = { color: 0x2278d6, finish: "metal" };
const darkWood: Paint = { color: 0x3b3026, finish: "parquet" };
const darkWall: Paint = { color: 0x3e484a, finish: "plaster" };
const deskBlue: Paint = { color: 0x2d5ca8, finish: "metal" };
const deskTop: Paint = { color: 0xb58f62, finish: "wood" };
const redWall: Paint = { color: 0x9c2024, finish: "plaster" };
const whiteDado: Paint = { color: 0xe6ebee, finish: "pool_tile" };
const corridorFloor: Paint = { color: 0x45494e, finish: "concrete_raw" };
const gurneySteel: Paint = { color: 0x9aa6ad, finish: "metal" };
const gurneySheet: Paint = { color: 0xe8edf2, finish: "fabric", shape: "sack" };
const gap = (at: number, width = 2.8) => ({ at, width, top: 2.95 });

/**
 * 3 Iconic Backrooms Sub-zones seamlessly connected to Level 0:
 * 1. White-Tiled Poolrooms (x = -16..3.5, z = 6..18): glossy white tiles, shallow turquoise
 *    pool, wooden plank bridges, curved blue water slide & floating beach balls
 * 2. Dark Classroom (x = 3.5..11.5, z = 6..18): eerie dim schoolroom with chalkboard,
 *    teacher's desk & 6 crawlable blue school desks/chairs
 * 3. Level ! Red-Blue Emergency Corridor (x = 11.5..16, z = -16..18): dramatic crimson-lit
 *    hospital escape corridor with crawlable gurneys, racks & glowing red ceiling beacons
 */
export function buildBackroomsSubzones(b: Builder, height: number) {
  const { block, wallX, wallZ, table } = b;

  // --- 1. Partition Walls Separating Level 0, Poolrooms, Dark Classroom & Level ! Corridor ---
  // South border of Level 0 (z = 6.0): wide portals into Poolrooms & Dark Classroom
  wallX(6.0, -16, 3.5, height, poolTile, [gap(-11.2, 3.0), gap(-2.2, 3.0)]);
  wallX(6.0, 3.5, 11.5, height, darkWall, [gap(7.4, 2.6)]);
  // Partition between Poolrooms & Dark Classroom (with side connecting door!)
  wallZ(3.5, 6.0, 18.0, height, poolTile, [gap(11.6, 2.4)]);
  // Spine wall separating Level ! Red Emergency Corridor (x = 11.5) with 3 wide portals!
  wallZ(
    11.5,
    -16,
    18,
    height,
    { upper: redWall, lower: whiteDado, dado: 1.2 },
    [gap(-11.0, 2.8), gap(2.6, 2.8), gap(13.2, 2.6)],
  );

  // --- 2. WHITE-TILED POOLROOMS (x = -16..3.5, z = 6..18) ---
  // Glossy white ceramic tile floor flush at exact y = 0.000
  block(-6.25, 12.0, 19.5, 12.0, 0.04, poolTile, -0.04);
  // Crisp white tile lining on south & west perimeter walls inside Poolrooms
  block(-6.25, 17.85, 19.4, 0.12, height, poolTile);
  block(-15.85, 12.0, 0.12, 11.9, height, poolTile);

  // White tiled pool pillars dividing the shallow turquoise basin
  for (const [px, pz] of [
    [-11.2, 12.0],
    [-6.2, 12.0],
    [-1.2, 12.0],
    [-6.2, 8.6],
    [-6.2, 15.6],
  ]) {
    block(px, pz, 0.92, 0.92, height, poolTile);
  }
  // Raised wooden plank walkways / bridges crossing the shallow turquoise water!
  const bridge1 = block(-6.2, 12.0, 16.4, 1.45, 0.14, plankBridge);
  bridge1.step = true;
  const bridge2 = block(-8.7, 12.0, 1.45, 7.6, 0.14, plankBridge);
  bridge2.step = true;
  // Blue water slide landing platform & stairs in northwest Poolrooms corner
  block(-13.8, 7.2, 2.4, 1.6, 1.35, poolTile);
  for (let i = 0; i < 6; i++) {
    const st = block(-12.4 + i * 0.28, 7.2, 0.28, 1.25, 1.35 - i * 0.22, poolTile);
    st.step = true;
  }
  // Smooth stepped climbable collision hulls matching the curved glossy blue slide (subzone-decor.ts)
  const slideHull: Paint = { color: 0, finish: "boundary" };
  for (const [sz, sy, sh] of [
    [7.9, 1.15, 0.34],
    [8.55, 0.94, 0.32],
    [9.2, 0.68, 0.32],
    [9.85, 0.42, 0.3],
    [10.45, 0.14, 0.28],
  ]) {
    const s = block(-13.8, sz, 1.05, 0.68, sh, slideHull, sy);
    s.step = true;
  }
  // Support pillars beneath slide chute
  for (const sz of [8.6, 9.8]) {
    block(-13.8, sz, 0.96, 0.14, sz < 9 ? 0.94 : 0.42, slideBlue);
  }
  // Solid climbable collision hulls for floating beach balls & full-rim inflatable rings (subzone-decor.ts)
  for (const [tx, tz, tr, kind] of poolToys) {
    if (kind === "ball") {
      block(tx, tz, tr * 1.9, tr * 1.9, tr * 1.65, { color: 0, finish: "boundary", shape: "column" });
    } else {
      block(tx, tz, tr * 2.65, tr * 2.65, tr * 0.68, { color: 0, finish: "boundary", shape: "column" });
    }
  }

  // --- 3. DARK CLASSROOM (x = 3.5..11.5, z = 6..18) ---
  // Moody dark wood floor flush at exact y = 0.000
  block(7.5, 12.0, 7.9, 12.0, 0.04, darkWood, -0.04);
  // Dark classroom back wall lining
  block(7.5, 17.85, 7.8, 0.12, height, darkWall);
  // Teacher's desk & bookshelf near chalkboard (south end)
  table(7.5, 16.4, 2.4, 0.95, 0.82, deskTop);
  block(4.5, 16.8, 1.4, 0.56, 2.05, { color: 0xffffff, model: "mansion/bookshelf" });
  // 6 Crawlable Blue School Desks & Blue Chairs!
  for (const [dx, dz] of schoolDesks) {
    table(dx, dz, 1.45, 0.78, 0.76, deskTop);
    // Blue school chair tucked right behind each desk
    block(dx, dz - 0.62, 0.52, 0.48, 0.44, deskBlue);
    block(dx, dz - 0.84, 0.52, 0.08, 0.46, deskBlue, 0.44);
  }

  // --- 4. LEVEL ! RED-BLUE EMERGENCY CORRIDOR (x = 11.5..16, z = -16..18) ---
  // Dark institutional corridor floor flush at exact y = 0.000
  block(13.75, 1.0, 4.4, 34.0, 0.04, corridorFloor, -0.04);
  // Crimson-and-white inner east corridor lining
  block(15.85, 1.0, 0.12, 33.8, 1.2, whiteDado);
  block(15.85, 1.0, 0.12, 33.8, height - 1.2, redWall, 1.2);
  // Crawlable hospital gurneys / stainless carts obstructing the emergency run!
  for (const [gx, gz] of [
    [14.4, -12.6],
    [13.0, -5.8],
    [14.5, 0.6],
    [13.0, 7.6],
    [14.4, 15.2],
  ]) {
    table(gx, gz, 1.15, 2.25, 0.82, gurneySteel);
    block(gx, gz, 1.08, 2.15, 0.18, gurneySheet, 0.82);
  }
  // Emergency corridor industrial racks, propane cylinders, cardboard & fire extinguisher
  block(15.1, -8.6, 1.0, 2.1, 2.2, {
    color: 0xffffff,
    model: "mansion/metal_rack",
    yaw: -Math.PI / 2,
  });
  block(15.1, 10.6, 1.0, 2.1, 2.2, {
    color: 0xffffff,
    model: "mansion/metal_rack",
    yaw: -Math.PI / 2,
  });
  block(12.4, -14.8, 0.44, 0.44, 0.82, { color: 0xc2c8cc, model: "mansion/propane_tank" });
  block(12.4, -1.6, 0.42, 0.42, 0.86, { color: 0xffffff, model: "mansion/fire_extinguisher" });
  block(12.6, 16.6, 0.88, 0.88, 0.72, { color: 0xffffff, model: "mansion/cardboard_box" });
}
