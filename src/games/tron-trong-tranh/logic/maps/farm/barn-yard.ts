import type { Builder, Paint } from "../builder";

export const barn = { x: 9.1, z: -12.1, w: 11.2, d: 9.4, loft: 3.0 };

/** Translucent green IBC water tote tanks wrapped in steel wire cages. */
export const ibcTotes = [
  [-8.6, -15.4, 0],
  [-7.2, -15.4, 0],
  [-8.6, -15.4, 1.26],
  [-7.2, -15.4, 1.26],
  [-5.7, -15.4, 0],
] as const;

/** Tall dark corrugated metal grain silo in the northwest corner. */
export const silo = { x: -12.8, z: -14.5, radius: 1.55, height: 5.2 };

/** Giant stacked round golden hay bales (2-tier climbable cover, matching original Indoor Country). */
export const roundHayStacks: ReadonlyArray<[number, number, number]> = [
  // Main iconic 2-tier stack in northwest mid-field (with propane tank on top!)
  [-12.4, -8.8, 0],
  [-10.7, -8.8, 0],
  [-9.0, -8.8, 0],
  [-7.3, -8.8, 0],
  [-11.55, -8.8, 1.45],
  [-9.85, -8.8, 1.45],
  [-8.15, -8.8, 1.45],
  // Side lower bale cluster along west studio wall
  [-13.6, -5.8, 0],
  [-13.6, -4.1, 0],
  [-13.6, -4.95, 1.45],
  // Secondary bale pile near northeast barn lane
  [1.4, -14.8, 0],
  [-0.3, -14.8, 0],
  [0.55, -14.8, 1.45],
];

const barnRed: Paint = { color: 0xffffff, finish: "barn_red" };
const trimWhite: Paint = { color: 0xf6f4ee, finish: "grain" };
const plank: Paint = { color: 0xb68452, finish: "wood" };
const darkWood: Paint = { color: 0x7a502d, finish: "wood" };
const hay: Paint = { color: 0xffffff, finish: "hay_bale" };
const roundBale: Paint = { color: 0xffffff, finish: "hay_bale", shape: "barrel" };
const steelDark: Paint = { color: 0x454f54, finish: "metal" };
const ibcGreen: Paint = { color: 0x2f8a3c, finish: "plaster" };
const crate: Paint = { color: 0xc89250, finish: "crate" };

/**
 * North half of Indoor Country:
 * - Classic Red Barn with white X-braced doors & walkable Hayloft ("Gác cỏ")
 * - Giant 2-tier stacked round golden hay bales + propane tank Easter egg
 * - Caged green-and-white IBC water tote stack
 * - Corrugated dark metal grain silo
 */
export function buildBarnYard(b: Builder) {
  const { block, wallX, wallZ, stairs } = b;

  // --- 1. Classic Red Wooden Barn & Walkable Hayloft ("Gác cỏ") ---
  const bx0 = 3.5,
    bx1 = 14.7,
    bz0 = -16.8,
    bz1 = -7.4;
  // South barn facade with wide main barn opening + stair lane opening
  wallX(bz1, bx0, bx1, 5.0, barnRed, [
    { at: 5.0, width: 2.3, top: 3.4 },
    { at: 9.8, width: 3.8, top: 4.3 },
  ]);
  // North barn rear wall (backing near studio wall)
  wallX(bz0, bx0, bx1, 5.0, barnRed);
  // West & east barn walls (west wall has wide side entry into studio)
  wallZ(bx0, bz0, bz1, 5.0, barnRed, [{ at: -11.2, width: 3.0, top: 3.3 }]);
  wallZ(bx1, bz0, bz1, 5.0, barnRed);

  // White structural corner posts and lintel beam on south facade
  for (const x of [bx0, 6.3, 7.8, 11.8, bx1]) {
    block(x, bz1 + 0.11, 0.22, 0.22, 5.05, trimWhite);
  }
  block((bx0 + bx1) / 2, bz1 + 0.11, bx1 - bx0 + 0.4, 0.24, 0.24, trimWhite, 4.82);

  // Walkable wooden hayloft ("Gác cỏ") at y = 3.0 covering z = -16.8..-14.0
  block((bx0 + bx1) / 2, -15.4, bx1 - bx0, 2.8, 0.2, plank, 2.8);
  // Loft wooden safety railing (open at stair landing x = 3.8..6.2)
  block(10.5, -14.08, 8.2, 0.12, 0.12, trimWhite, 3.85);
  for (const x of [6.6, 8.6, 10.6, 12.6, 14.4]) {
    block(x, -14.08, 0.12, 0.12, 0.92, trimWhite, 3.0);
  }
  // Walkable wooden staircase at x = 5 rising from z = -9.6 to z = -14.4 (exact y = 3.0)
  stairs(5.0, -9.6, 2.1, 15, 0.2, 0.32, -1, plank);

  // Loft & ground-floor barn interior cover: hay bales, work table, ladder, barrels, broom
  for (const x of [8.2, 11.2, 13.4]) {
    block(x, -15.65, 1.45, 1.35, 1.05, hay, 3.0);
  }
  block(13.4, -15.65, 1.1, 1.1, 0.85, crate, 4.05);
  // Barn interior ground floor cover (leaving stair x=3.8..6.2 & doorway x=8..11.6 clear)
  block(13.2, -11.4, 1.5, 1.5, 1.15, roundBale);
  block(13.2, -9.8, 1.5, 1.5, 1.15, roundBale);
  block(13.2, -10.6, 1.4, 1.4, 1.15, roundBale, 1.15);
  block(8.4, -15.6, 1.5, 1.3, 1.0, hay);
  block(10.2, -15.6, 1.2, 1.2, 0.9, crate);
  block(12.2, -15.6, 0.85, 0.85, 1.08, {
    color: 0xffffff,
    model: "mansion/barrel",
  });
  block(13.8, -14.4, 0.85, 0.85, 1.08, {
    color: 0xffffff,
    model: "mansion/barrel",
  });
  block(7.2, -16.4, 0.65, 0.45, 2.75, {
    color: 0xffffff,
    model: "mansion/ladder",
  });
  block(11.6, -16.3, 0.38, 0.38, 1.45, {
    color: 0xffffff,
    model: "mansion/broom",
  });

  // Seal narrow 0.1–0.2 m service cracks between barn outer walls and studio shell
  block(14.88, barn.z, 0.24, barn.d + 0.4, 5.2, { color: 0, finish: "boundary" });
  block(barn.x, -16.92, barn.w + 0.4, 0.2, 5.2, { color: 0, finish: "boundary" });

  // Gambrel roof collision cap tracing exact analytical top surfaces of lower (4.92..6.85 m)
  // & upper (6.85..7.75 m) roof slabs in cutouts.ts at 8 cm vertical resolution (zero leg sinking!).
  const roofHull: Paint = { color: 0, finish: "boundary" };
  const rise = 0.08;
  for (let i = 0; i < 35; i++) {
    const y0 = 4.94 + i * rise;
    const yEval = y0 + rise * 0.35;
    const halfW =
      yEval <= 6.85
        ? 4.617 + (5.922 - yEval) / 0.7625
        : Math.max(0.28, 1.748 + (7.286 - yEval) / 0.266);
    const slab = block(barn.x, barn.z, halfW * 2, barn.d + 0.6, rise, roofHull, y0);
    slab.step = true;
  }

  // --- 2. Giant Stacked Round Golden Hay Bales & Propane Tank ---
  for (const [x, z, y] of roundHayStacks) {
    block(x, z, 1.65, 1.65, 1.45, roundBale, y);
  }
  // Stepped rectangular hay bales beside the big stack so players can climb up to tier 2!
  block(-6.1, -8.8, 1.05, 1.4, 0.72, hay);
  block(-6.1, -7.8, 0.95, 0.9, 0.72, hay);
  block(-6.1, -8.8, 0.95, 1.1, 0.65, hay, 0.72);
  // Iconic grey propane gas cylinder perched on the hay bale (direct from original!)
  block(-10.5, -8.25, 0.42, 0.42, 0.76, {
    color: 0xd0d4d8,
    model: "mansion/propane_tank",
  }, 1.45);
  // Wooden barrels & cardboard crates tucked behind the hay stack
  block(-11.2, -11.4, 0.85, 0.85, 1.05, {
    color: 0xffffff,
    model: "mansion/barrel",
  });
  block(-9.8, -11.6, 0.9, 0.9, 0.72, {
    color: 0xffffff,
    model: "mansion/cardboard_box",
  });

  // --- 3. Stacked Green-and-White Caged IBC Water Totes ---
  for (const [x, z, y] of ibcTotes) {
    // Plastic pallet base
    block(x, z, 1.24, 1.12, 0.14, darkWood, y);
    // Translucent green liquid tote body (cage bars drawn in cutouts.ts)
    block(x, z, 1.14, 1.02, 1.08, ibcGreen, y + 0.14);
  }

  // --- 4. Corrugated Dark Metal Grain Silo (Northwest Corner) + Conical Roof ---
  block(silo.x, silo.z, silo.radius * 2, silo.radius * 2, silo.height, {
    ...steelDark,
    shape: "column",
  });
  // Silo base concrete ring
  block(silo.x, silo.z, silo.radius * 2 + 0.3, silo.radius * 2 + 0.3, 0.36, {
    color: 0x7f8580,
    finish: "concrete_raw",
    shape: "column",
  });
  // Stepped climbable conical roof & top vent cap (visual cone rendered in cutouts.ts)
  const colHull: Paint = { color: 0, finish: "boundary", shape: "column" };
  for (let i = 0; i < 6; i++) {
    const r = (silo.radius + 0.14) * (1 - i / 6);
    const tier = block(silo.x, silo.z, Math.max(0.56, r * 2), Math.max(0.56, r * 2), 0.24, colHull, silo.height + i * 0.24);
    tier.step = true;
  }
  block(silo.x, silo.z, 0.68, 0.68, 0.34, colHull, silo.height + 1.33);

  // --- 5. North-Central Wooden Step Deck / Loading Stage (in front of silo/barn lane) ---
  block(-3.2, -13.6, 3.6, 2.2, 0.52, plank);
  block(-3.2, -14.8, 2.4, 1.2, 0.52, plank, 0.52);
  block(-4.2, -13.5, 0.9, 0.9, 0.82, crate, 0.52);
  block(-2.2, -14.7, 0.85, 0.85, 0.75, {
    color: 0xffffff,
    model: "mansion/cardboard_box",
  }, 1.04);
  // Hanging hot-air balloon basket, skirt & 4-tier sphere-profiled envelope (fixtures.ts)
  block(2.8, -10.8, 0.9, 0.9, 0.62, colHull, 1.85);
  block(2.8, -10.8, 0.86, 0.86, 0.34, colHull, 2.82);
  block(2.8, -10.8, 2.24, 2.24, 0.62, colHull, 3.16);
  block(2.8, -10.8, 2.84, 2.84, 1.48, colHull, 3.78);
  block(2.8, -10.8, 2.3, 2.3, 0.58, colHull, 5.26);
  block(2.8, -10.8, 1.4, 1.4, 0.34, colHull, 5.84);
  // Overhead North HVAC ventilation duct & studio ceiling cross-girders (fixtures.ts)
  block(-4.5, -16.45, 16.0, 1.06, 0.94, { color: 0, finish: "boundary" }, 7.21);
  for (const gz of [-12, -5, 2, 8]) {
    block(0, gz, 29.9, 0.26, 0.26, { color: 0, finish: "boundary" }, 7.95);
  }
}
