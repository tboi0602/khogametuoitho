import type { Builder, Paint } from "../builder";

export const laundryStairX = -9.4;
export const laundryStairZ = -0.05;

/** Glossy bright floor balloon clusters in Green Corridor: [x, y, z, colorHex]. */
export const corridorBalloons: ReadonlyArray<[number, number, number, number]> = [
  [-6.6, 0.22, 2.75, 0xf15bb5],
  [-6.2, 0.2, 2.95, 0x2ec4b6],
  [-6.45, 0.21, 3.15, 0xffca3a],
  [2.5, 0.22, 2.65, 0x8ac926],
  [2.85, 0.2, 2.85, 0xf15bb5],
  [2.65, 0.21, 3.05, 0x3a86ff],
  [9.1, 0.22, 2.95, 0xffca3a],
  [9.45, 0.2, 2.75, 0xe63946],
  [14.2, 0.21, 0.45, 0x2ec4b6],
  [14.55, 0.22, 0.72, 0xf15bb5],
];

/**
 * Room 2: Green Damask Corridor (x: -16..16, z: -1..4, height: 3.6 m)
 * Vibrant olive-green Baroque damask wallpaper over dark mahogany wainscot,
 * iconic black-and-white checkered marble floor, tall ceramic urn vases,
 * leather wall benches, vintage cabinets, velvet stanchions, floor balloons,
 * plus the west wooden staircase rising smoothly to the Upper Red Laundry Room.
 */
export function buildCorridor(b: Builder) {
  const { block, wallX, stairsX, table } = b;
  const greenWall = {
    upper: { color: 0xffffff, finish: "damask_green" as const },
    lower: { color: 0xffffff, finish: "mahogany" as const },
    dado: 1.15,
  };
  const checker: Paint = { color: 0xffffff, finish: "checker" };
  const darkWood: Paint = { color: 0x4b2416, finish: "wood" };
  const leather: Paint = { color: 0x4b2116, finish: "fabric" };
  const brass: Paint = { color: 0xe6b450, finish: "brass" };

  // Checkered marble floor (exact top y = 0.000)
  block(0, 1.5, 32, 5.0, 0.04, checker, -0.04);

  // Corridor ceiling / Upper Laundry structural slabs at y = 3.36..3.56
  // (topped by the 0.04 m Laundry checker floor so top sits at exact y = 3.600)
  // leaving a clean stairwell opening at x: -14.8..-9.2, z: -0.9..0.85!
  block(3.4, 1.5, 25.2, 5.0, 0.2, darkWood, 3.36); // x: -9.2..+16, z: -1..4
  block(-12.6, 2.42, 6.8, 3.15, 0.2, darkWood, 3.36); // x: -16..-9.2, z: 0.85..4 (south of stairwell)
  block(-15.4, -0.02, 1.2, 1.75, 0.2, darkWood, 3.36); // x: -16..-14.8, z: -0.9..0.85 (top landing!)

  // North corridor wall (z = -1) for west wing (x:-16..-8), east wing (x:8..16),
  // plus thin green damask cladding on the south corridor face of the Banquet Hall wall (x:-8..8)
  wallX(-1, -16, -8, 3.6, greenWall);
  wallX(
    -0.88,
    -7.8,
    7.8,
    2.45,
    { color: 0xffffff, finish: "damask_green" },
    [
      { at: 0, width: 3.9, top: 1.8 },
      { at: 6.4, width: 2.3, top: 1.6 },
    ],
    0.04,
    1.15,
  );
  wallX(-1, 8, 16, 3.6, greenWall, [{ at: 12.0, width: 2.3, top: 2.65 }]);
  // Upper seal above corridor ceiling facing Blue Parlor (y = 3.6..6.4) so loft/climbers cannot enter attic
  wallX(-1, 8, 16, 2.8, { color: 0xffffff, finish: "damask_blue" }, [], 0.2, 3.6);

  // South corridor wall (z = 4): doors into Emerald Restroom, Oak Library, and Brick Warehouse
  wallX(4, -16, 16, 3.6, greenWall, [
    { at: -12.0, width: 2.3, top: 2.7 }, // Emerald Restroom
    { at: -2.0, width: 3.2, top: 2.9 }, // Grand Oak Library
    { at: 7.4, width: 2.3, top: 2.7 }, // Brick Warehouse west door
    { at: 13.4, width: 2.3, top: 2.7 }, // Brick Warehouse east door
  ]);
  // Seal upper ceiling step-gaps above z = 4 (Library ceiling 4.4 m, Warehouse ceiling 4.6 m)
  wallX(4, -2, 4, 0.8, { color: 0x8b552c, finish: "wood" }, [], 0.2, 3.6);
  wallX(4, 4, 16, 1.0, { color: 0xffffff, finish: "brick_aged" }, [], 0.2, 3.6);

  // West back staircase rising toward -x from x = -9.4 to x = -14.8 (18 steps x 0.20 m = 3.60 m)
  stairsX(laundryStairX, laundryStairZ, 1.65, 18, 0.2, 0.3, -1, darkWood);
  // Handrail along south side of stairwell (leaves 1.45 m turn clearance at top landing x: -16..-14.55)
  block(-11.95, 0.82, 5.2, 0.1, 0.1, darkWood, 3.6 + 0.84);
  for (let x = -14.5; x <= -9.4; x += 0.85) {
    block(x, 0.82, 0.06, 0.06, 0.84, darkWood, 3.6);
  }

  // Tall cream-marbled ceramic floor vases (signature corridor hiding props!)
  for (const [vx, vz] of [
    [-7.3, 3.1],
    [3.2, 3.1],
    [4.4, -0.2],
    [9.8, 3.1],
    [15.1, 0.3],
    [-15.1, 3.1],
  ]) {
    block(vx, vz, 0.72, 0.72, 1.48, {
      color: 0xffffff,
      model: "mansion/vase",
    });
  }

  // Dark leather corridor benches (open legs underneath) & vintage wooden chests
  for (const [bx, bz] of [
    [-5.2, 3.3],
    [1.6, 3.3],
    [10.2, -0.3],
  ]) {
    table(bx, bz, 1.85, 0.74, 0.56, darkWood);
    block(bx, bz, 1.82, 0.72, 0.16, { ...leather, shape: "sack" }, 0.56);
  }

  // Drawer cabinets & armchairs tucked along corridor bays
  block(4.8, 3.35, 1.35, 0.68, 1.12, {
    color: 0xffffff,
    model: "mansion/drawer_cabinet",
    yaw: Math.PI,
  });
  block(-6.4, -0.25, 1.35, 0.68, 1.12, {
    color: 0xffffff,
    model: "mansion/drawer_cabinet",
    yaw: 0,
  });
  block(-8.6, 3.05, 1.05, 0.98, 1.05, {
    color: 0xffffff,
    model: "mansion/armchair",
    yaw: Math.PI,
  });
  block(15.0, 2.8, 1.05, 0.98, 1.05, {
    color: 0xffffff,
    model: "mansion/armchair",
    yaw: -Math.PI / 2,
  });

  // Fire extinguisher near Restroom door & velvet stanchions near Library archway
  block(-10.3, 3.55, 0.34, 0.34, 0.78, {
    color: 0xffffff,
    model: "mansion/fire_extinguisher",
  });
  for (const sx of [-4.2, 0.2]) {
    block(sx, 2.6, 0.3, 0.3, 0.08, { ...brass, shape: "column" });
    block(sx, 2.6, 0.08, 0.08, 1.0, { ...brass, shape: "column" }, 0.08);
  }
  // Solid climbable hulls for glossy floor balloon clusters (visual spheres in decor.ts)
  for (const [bx, , bz] of corridorBalloons) {
    block(bx, bz, 0.42, 0.42, 0.42, { color: 0, finish: "boundary", shape: "column" });
  }
}
