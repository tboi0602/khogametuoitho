import type { Builder, Paint } from "../builder";

export const parlorLoftY = 2.8;
export const parlorStairX = 14.85;
export const parlorStairZ = -8.4;

/**
 * Room 4: Blue Damask Antique Parlor & Loft (x: 8..16, z: -16..-1, height: 6.2 m)
 * Dusty worn blue Baroque damask wallpaper over mahogany dado, warm herringbone
 * parquet floor, white ceiling with octagonal/round dome lamp, internal wooden
 * staircase to a cozy loft overlooking the room, bentwood coat rack by the south
 * doorway (steam_8), step-ladder, drawer cabinets, crimson armchairs, vintage suitcases.
 */
export function buildParlor(b: Builder) {
  const { block, stairs, table } = b;
  const blueWall = {
    upper: { color: 0xffffff, finish: "damask_blue" as const },
    lower: { color: 0xffffff, finish: "mahogany" as const },
    dado: 1.15,
  };
  const parquet: Paint = { color: 0xffffff, finish: "parquet" };
  const darkWood: Paint = { color: 0x4e2718, finish: "wood" };
  const ceilingPlaster: Paint = { color: 0xebe6dc, finish: "plaster" };

  // Parquet hardwood floor (exact top y = 0.000) & ceiling
  block(12, -8.5, 8.0, 15.0, 0.04, parquet, -0.04);
  block(12, -8.5, 8.0, 15.0, 0.2, ceilingPlaster, 6.2);

  // Blue damask interior cladding on east & north outer walls
  b.wallZ(15.88, -16, -1, 6.2, blueWall, [], 0.08);
  b.wallX(-15.88, 8, 16, 6.2, blueWall, [], 0.08);

  // --- Internal Wooden Loft (y = 2.80 m) & 14-step Staircase ---
  // Loft deck along north end (x: 8.1..15.8, z: -15.8..-12.6)
  block(12.0, -14.2, 7.8, 3.2, 0.2, darkWood, parlorLoftY - 0.2);
  // Loft wooden balustrade leaving open landing at x: 14.0..15.8
  block(11.0, -12.65, 5.8, 0.1, 0.1, darkWood, parlorLoftY + 0.85);
  for (let x = 8.3; x <= 13.8; x += 0.55) {
    block(x, -12.65, 0.06, 0.06, 0.85, darkWood, parlorLoftY);
  }
  // 14 steps x 0.20 m = 2.80 m rising toward -z along east wall
  stairs(parlorStairX, parlorStairZ, 1.75, 14, 0.2, 0.3, -1, darkWood);

  // --- Signature Parlor Props ---
  // Tall wooden bentwood coat rack right beside south doorway (steam_8!)
  const rackX = 13.8,
    rackZ = -2.1;
  block(rackX, rackZ, 0.56, 0.56, 0.08, { ...darkWood, shape: "column" });
  block(rackX, rackZ, 0.1, 0.1, 1.88, { ...darkWood, shape: "column" }, 0.08);
  for (const [dx, dz] of [
    [-0.22, 0],
    [0.22, 0],
    [0, -0.22],
    [0, 0.22],
  ]) {
    block(rackX + dx, rackZ + dz, 0.08, 0.08, 0.22, darkWood, 1.68);
  }

  // Crimson tufted armchairs & antique side tables
  block(9.4, -13.6, 1.05, 1.0, 1.05, {
    color: 0xffffff,
    model: "mansion/armchair",
    yaw: Math.PI / 4,
  });
  block(9.5, -5.2, 1.05, 1.0, 1.05, {
    color: 0xffffff,
    model: "mansion/armchair",
    yaw: Math.PI / 2,
  });
  // Round coffee table with antique vase
  block(11.4, -5.4, 1.0, 1.0, 0.62, {
    color: 0xffffff,
    model: "mansion/round_table",
  });
  block(11.4, -5.4, 0.34, 0.34, 0.56, {
    color: 0xffffff,
    model: "mansion/vase",
  }, 0.62);

  // Wooden drawer cabinets & step-ladder (sb_2!)
  block(15.4, -5.6, 0.72, 1.45, 1.15, {
    color: 0xffffff,
    model: "mansion/drawer_cabinet",
    yaw: -Math.PI / 2,
  });
  block(11.2, -14.8, 1.45, 0.72, 1.15, {
    color: 0xffffff,
    model: "mansion/drawer_cabinet",
    yaw: 0,
  }, parlorLoftY);
  // Corner standing floor lamp 2-tier collision hull (pole + wide shade in fixtures.ts)
  block(14.2, -13.5, 0.42, 0.42, 1.7, {
    color: 0,
    finish: "boundary",
    shape: "column",
  });
  block(14.2, -13.5, 0.66, 0.66, 0.38, {
    color: 0,
    finish: "boundary",
    shape: "column",
  }, 1.7);
  block(10.0, -10.8, 0.75, 0.55, 2.05, {
    color: 0xffffff,
    model: "mansion/ladder",
    yaw: 0.35,
  });

  // Vintage suitcases & cardboard boxes tucked under the loft / stairs
  block(13.2, -11.4, 0.78, 0.52, 0.48, {
    color: 0x45638c,
    model: "mansion/suitcase",
    yaw: 0.3,
  });
  block(13.2, -11.4, 0.68, 0.45, 0.42, {
    color: 0x5f422e,
    model: "mansion/suitcase",
    yaw: -0.2,
  }, 0.48);
  block(9.2, -2.2, 0.76, 0.76, 0.72, {
    color: 0xffffff,
    model: "mansion/cardboard_box",
    yaw: 0.18,
  });

  // Loft reading desk (crawlable) + tall vase
  table(9.5, -14.6, 1.4, 0.85, 0.82, darkWood, parlorLoftY);
  block(13.2, -14.8, 0.58, 0.58, 1.18, {
    color: 0xffffff,
    model: "mansion/vase",
  }, parlorLoftY);
}
