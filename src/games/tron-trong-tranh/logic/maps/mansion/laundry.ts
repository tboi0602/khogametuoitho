import type { Builder, Paint } from "../builder";

const floorY = 3.6;

/**
 * Room 3: Upper Red Damask Laundry & Linen Room (x: -16..-2, z: -1..4, y: 3.6..7.0 m)
 * Deep burgundy Baroque damask walls, black-and-white checker floor, dark aged plank ceiling,
 * rows of front-loading washing machines (red/green/yellow), wooden sorting tables piled
 * with blue/yellow/grey folded towels, stepped cardboard box storage corner, blue laundry
 * carts, fire extinguisher, and overhead clotheslines (rendered in decor).
 */
export function buildLaundry(b: Builder) {
  const { block, wallX, wallZ, table } = b;
  const redWall = {
    upper: { color: 0xffffff, finish: "damask_red" as const },
    lower: { color: 0xffffff, finish: "mahogany" as const },
    dado: 1.05,
  };
  const checker: Paint = { color: 0xffffff, finish: "checker" };
  const ceilingWood: Paint = { color: 0x3b2216, finish: "wood" };
  const tableWood: Paint = { color: 0x623b24, finish: "wood" };
  const metal: Paint = { color: 0x525b60, finish: "metal" };
  const cartBlue: Paint = { color: 0x1d4e9e, finish: "fabric" };
  const towelBlue: Paint = { color: 0x2a4dd6, finish: "fabric", shape: "sack" };
  const towelGold: Paint = { color: 0xe6a119, finish: "fabric", shape: "sack" };
  const towelGrey: Paint = { color: 0xd4d7dc, finish: "fabric", shape: "sack" };

  // Checkered tile overlay on upper floor (exact top y = floorY = 3.600)
  block(-5.6, 1.5, 7.2, 5.0, 0.04, checker, floorY - 0.04);
  block(-12.6, 2.42, 6.8, 3.15, 0.04, checker, floorY - 0.04);
  block(-15.4, -0.02, 1.2, 1.75, 0.04, checker, floorY - 0.04);

  // Dark plank ceiling at y = 7.0
  block(-9, 1.5, 14.2, 5.2, 0.2, ceilingWood, 7.0);

  // Perimeter walls of Laundry (y = 3.6..7.0)
  // North wall (z = -1) from x = -16..-8 is solid (x = -8..-2 already has door at x = -6.8 in banquet-hall)
  wallX(-1, -16, -8, 3.4, redWall, [], 0.2, floorY);
  // South wall (z = 4)
  wallX(4, -16, -2, 3.4, redWall, [], 0.2, floorY);
  // East wall (x = -2)
  wallZ(-2, -1, 4, 3.4, redWall, [], 0.2, floorY);

  // Row of 4 industrial front-loading washing machines along south wall (red, green, yellow, red)
  const washerColors = [0x8b2429, 0x2e6d3e, 0xc7922c, 0x8b2429];
  washerColors.forEach((col, i) => {
    const wx = -12.6 + i * 1.15;
    block(wx, 3.35, 1.0, 0.92, 1.22, { color: col, finish: "metal" }, floorY);
    // Dark round front drum door protruding slightly
    block(
      wx,
      2.86,
      0.66,
      0.08,
      0.66,
      { color: 0x1a1e22, finish: "metal", shape: "barrel" },
      floorY + 0.26,
    );
  });

  // Wooden sorting tables piled high with colourful folded towels (crawl space underneath!)
  const towelTables: [number, number][] = [
    [-8.4, 1.45],
    [-6.0, 1.45],
  ];
  for (const [tx, tz] of towelTables) {
    table(tx, tz, 2.1, 1.1, 0.86, tableWood, floorY);
    // 3 thick folded stacks per table (blue, yellow, light grey)
    for (let k = 0; k < 4; k++)
      block(tx - 0.65, tz, 0.62, 0.54, 0.14, towelBlue, floorY + 0.86 + k * 0.14);
    for (let k = 0; k < 3; k++)
      block(tx, tz - 0.1, 0.62, 0.54, 0.14, towelGold, floorY + 0.86 + k * 0.14);
    for (let k = 0; k < 5; k++)
      block(tx + 0.65, tz + 0.05, 0.62, 0.54, 0.14, towelGrey, floorY + 0.86 + k * 0.14);
  }

  // Blue canvas wheeled laundry cart
  block(-13.8, 2.9, 0.96, 0.72, 0.86, cartBlue, floorY + 0.14);
  block(-13.8, 2.9, 0.92, 0.68, 0.14, metal, floorY);

  // Stacked cardboard box storage corner (east wall x = -4.2..-2.4, stepped climbable)
  for (const [bx, bz, bh, by, yaw] of [
    [-2.75, 2.8, 0.72, 0, 0.12],
    [-2.75, 1.9, 0.68, 0, -0.08],
    [-3.55, 2.8, 0.66, 0, 0.25],
    [-2.8, 2.35, 0.64, 0.72, -0.15],
    [-2.75, 0.2, 0.7, 0, 0.05],
    [-2.75, 0.2, 0.58, 0.7, 0.4],
  ]) {
    block(
      bx,
      bz,
      0.72,
      0.72,
      bh,
      { color: 0xffffff, model: "mansion/cardboard_box", yaw },
      floorY + by,
    );
  }

  // Fire extinguisher & gold ornate wall mirror
  block(-5.0, 3.45, 0.34, 0.34, 0.78, {
    color: 0xffffff,
    model: "mansion/fire_extinguisher",
  }, floorY);
  block(-15.72, 2.3, 0.18, 0.95, 1.25, {
    color: 0xffffff,
    model: "mansion/mirror",
    yaw: Math.PI / 2,
  }, floorY + 1.35);

  // Twin overhead clotheslines & hanging garments solid climbable hulls (visual meshes in decor.ts)
  const lineHull: Paint = { color: 0, finish: "boundary" };
  const lineY = 5.75;
  for (const [lineIdx, lz] of [
    [0, 0.55],
    [1, 2.35],
  ] as const) {
    block(-8.9, lz, 13.4, 0.08, 0.08, lineHull, lineY - 0.04);
    for (let i = 0; i < 11; i++) {
      const gx = -14.6 + i * 1.12 + lineIdx * 0.22;
      if (gx > -2.6) continue;
      const gh = 0.68 + ((i + lineIdx) % 3) * 0.16;
      const gw = 0.52 + ((i * 3) % 2) * 0.18;
      block(gx, lz, gw, 0.08, gh, lineHull, lineY - gh - 0.04);
    }
  }
}
