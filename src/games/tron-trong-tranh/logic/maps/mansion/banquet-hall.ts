import type { Builder, Paint } from "../builder";

export const stairX = -4.2;
export const stairZ = -8.6;
export const balconyY = 3.6;

/**
 * Room 1: Grand Banquet Hall (x: -8..8, z: -16..-1, height: 7.8 m)
 * Dark mahogany framed walls, cream marble floor with black diamond accents,
 * coffered ceiling, ONE grand wooden staircase rising to an L/U mezzanine,
 * black grand piano, round draped banquet tables, white fluted columns,
 * and bronze/white rearing horse statues.
 */
export function buildBanquetHall(b: Builder) {
  const { block, wallX, wallZ, stairs, table, lineup } = b;
  const mahogany: Paint = { color: 0xffffff, finish: "mahogany" };
  const darkWood: Paint = { color: 0x4e2718, finish: "wood" };
  const railWood: Paint = { color: 0x5c2e1c, finish: "wood" };
  const marbleDot: Paint = { color: 0xffffff, finish: "marble_dot" };
  const coffer: Paint = { color: 0xffffff, finish: "ceiling_coffer" };
  const plasterWhite: Paint = { color: 0xefe9dc, finish: "plaster" };
  const brass: Paint = { color: 0xe2ad4c, finish: "brass" };
  const clothRed: Paint = { color: 0x6f1a24, finish: "fabric" };
  const clothWhite: Paint = { color: 0xeee8dc, finish: "fabric" };
  const boundary: Paint = { color: 0, finish: "boundary" };

  // Banquet Hall floor (exact top y = 0.000) & coffered ceiling
  block(0, -8.5, 16, 15, 0.04, marbleDot, -0.04);
  block(0, -8.5, 16, 15, 0.2, coffer, 7.6);

  // Line-up divider screen at z = -5 (preserves spawn invariant z = -5, x = -7..5.6)
  // Kept at 3.1 m so the 7.8 m coffered hall, chandeliers & balcony soar above it.
  lineup(3.1, mahogany);
  // Moulded top cap on the line-up divider
  block(-0.7, -5.1, 12.8, 0.34, 0.14, darkWood, 3.1);

  // West wall of Banquet Hall (x = -8, separates Kitchen below & opens to Laundry above)
  wallZ(-8, -16, -1, 3.6, mahogany, [
    { at: -11.5, width: 2.4, top: 2.75 }, // Door under balcony into Kitchen
    { at: -3.0, width: 2.4, top: 2.75 }, // South service door into Kitchen
  ]);
  wallZ(-8, -16, -1, 4.2, mahogany, [], 0.2, 3.6);

  // East wall of Banquet Hall (x = +8, separates Blue Parlor)
  wallZ(8, -16, -1, 7.8, mahogany, [
    { at: -8.5, width: 2.6, top: 2.85 }, // Grand double doorway into Blue Parlor
    { at: -3.0, width: 2.2, top: 2.75 }, // South parlor entry
  ]);

  // South wall of Banquet Hall (z = -1, opens into Green Damask Corridor)
  wallX(
    -1,
    -8,
    8,
    3.6,
    mahogany,
    [
      { at: 0, width: 3.8, top: 2.95 }, // Grand columned portal to Green Corridor
      { at: 6.4, width: 2.2, top: 2.75 }, // Side pass past the lineup screen
    ],
  );
  // Upper south wall (y = 3.6..7.8): door at x = -6.8 enters Red Laundry Room
  wallX(
    -1,
    -8,
    8,
    4.2,
    mahogany,
    [{ at: -6.8, width: 2.1, top: 2.75 }],
    0.2,
    3.6,
  );

  // --- ONE Grand Sweeping Wooden Staircase (18 steps x 0.20 m = 3.60 m) ---
  stairs(stairX, stairZ, 2.5, 18, 0.2, 0.3, -1, darkWood);
  // Stair balustrades & newel posts
  for (const edge of [-1, 1]) {
    const rx = stairX + edge * 1.28;
    for (let i = 0; i < 18; i += 2) {
      const sz = stairZ - (i + 0.5) * 0.3;
      const sy = (i + 1) * 0.2;
      block(rx, sz, 0.08, 0.08, 0.85, railWood, sy);
    }
    for (let i = 0; i < 18; i++) {
      const sz = stairZ - (i + 0.5) * 0.3;
      const sy = (i + 1) * 0.2 + 0.82;
      block(rx, sz, 0.11, 0.32, 0.1, railWood, sy);
    }
    // Bottom newel post
    block(rx, stairZ + 0.12, 0.22, 0.22, 1.15, darkWood);
  }

  // --- L/U-Shaped Mezzanine Balcony (y = 3.60 m) ---
  // North balcony deck (x: -8..8, z: -16..-14)
  block(0, -15.0, 16, 2.0, 0.2, darkWood, balconyY - 0.2);
  // West balcony deck extending south straight to the Red Laundry doorway (x: -8..-5.6, z: -14..-1)
  block(-6.8, -7.5, 2.4, 13.0, 0.2, darkWood, balconyY - 0.2);
  // East balcony overlook (x: 5.6..8, z: -14..-6.2)
  block(6.8, -10.1, 2.4, 7.8, 0.2, darkWood, balconyY - 0.2);

  // Balcony railings (leaving open gap at stair landing x = -5.5..-2.9)
  const railBar = (
    x: number,
    z: number,
    w: number,
    d: number,
    posts: number,
    alongX: boolean,
  ) => {
    block(x, z, w, d, 0.1, railWood, balconyY + 0.86);
    for (let i = 0; i <= posts; i++) {
      const t = i / posts - 0.5;
      block(
        alongX ? x + t * w : x,
        alongX ? z : z + t * d,
        0.06,
        0.06,
        0.86,
        railWood,
        balconyY,
      );
    }
  };
  // North rail segments
  railBar(-6.75, -14.05, 2.2, 0.1, 5, true);
  railBar(2.55, -14.05, 10.6, 0.1, 20, true);
  // West balcony inner rail
  railBar(-5.65, -7.5, 0.1, 12.8, 22, false);
  // East balcony inner & south rails
  railBar(5.65, -10.1, 0.1, 7.6, 14, false);
  railBar(6.8, -6.25, 2.3, 0.1, 5, true);

  // Support posts beneath balconies
  for (const [x, z] of [
    [-5.75, -13.9],
    [-5.75, -6.2],
    [5.75, -13.9],
    [5.75, -6.3],
  ]) {
    block(x, z, 0.34, 0.34, balconyY - 0.24, darkWood);
  }

  // White fluted architectural columns flanking the south grand portal & east doorway
  for (const [x, z] of [
    [-2.15, -1.25],
    [2.15, -1.25],
    [7.6, -10.1],
    [7.6, -6.9],
  ]) {
    block(x, z, 0.58, 0.58, 0.36, plasterWhite);
    block(x, z, 0.44, 0.44, 3.0, { ...plasterWhite, shape: "column" }, 0.36);
    block(x, z, 0.62, 0.62, 0.24, plasterWhite, 3.36);
  }

  // --- Signature Hero Props ---
  // Black Grand Piano collision hull tucked under west balcony (aligned with grandPiano at -6.85, -7.6)
  block(-6.85, -8.35, 1.52, 2.08, 0.96, boundary);
  block(-6.85, -6.88, 0.92, 0.4, 0.54, boundary); // Piano bench

  // 4 Round Draped Banquet Tables (open clearance underneath for crawling!) + GLB Dining Chairs
  const banquetTables: [number, number, Paint][] = [
    [-0.6, -11.2, clothRed],
    [3.5, -11.4, clothWhite],
    [2.8, -7.6, clothRed],
    [-1.2, -7.5, clothWhite],
  ];
  for (const [tx, tz, cloth] of banquetTables) {
    // Tabletop & pedestal leaving ~0.72 m crawl height under edges
    table(tx, tz, 1.45, 1.45, 0.82, darkWood);
    block(tx, tz, 1.56, 1.56, 0.12, { ...cloth, shape: "column" }, 0.72);
    // 3 GLB dining chairs tucked naturally around each table
    const chairs: [number, number, number][] = [
      [tx - 1.05, tz, Math.PI / 2],
      [tx + 1.05, tz, -Math.PI / 2],
      [tx, tz + 1.05, Math.PI],
    ];
    for (const [cx, cz, yaw] of chairs) {
      block(cx, cz, 0.56, 0.56, 1.02, {
        color: 0xffffff,
        model: "mansion/dining_chair",
        yaw,
      });
    }
  }

  // Iconic Rearing Horse Statues (1 glossy bronze, 1 white marble)
  block(6.6, -12.0, 0.85, 1.05, 0.42, darkWood);
  block(6.6, -12.0, 0.72, 1.05, 1.55, {
    color: 0xffffff,
    model: "mansion/horse_statue",
    variant: "bronze",
    yaw: -Math.PI / 2,
  }, 0.42);
  block(-6.8, -13.1, 0.8, 0.95, 0.38, plasterWhite);
  block(-6.8, -13.1, 0.72, 1.05, 1.5, {
    color: 0xffffff,
    model: "mansion/horse_statue",
    variant: "marble_white",
    yaw: Math.PI / 3,
  }, 0.38);

  // Brass serving trolley near east side
  table(5.8, -8.8, 1.1, 0.65, 0.82, brass);
  block(5.8, -8.8, 0.52, 0.45, 0.42, {
    color: 0xffffff,
    model: "mansion/wine_bottles",
  }, 0.82);

  // 3 Grand Crystal Chandeliers (high overhead, non-obstructive visual GLBs)
  for (const [cx, cz] of [
    [-3.5, -11.5],
    [1.5, -11.5],
    [4.8, -7.8],
  ]) {
    block(cx, cz, 2.0, 2.0, 1.85, {
      color: 0xffffff,
      model: "mansion/chandelier",
    }, 5.7);
  }
}
