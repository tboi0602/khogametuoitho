import type { Builder, Paint } from "../builder";

/**
 * Rooms 5 & 6:
 * - Room 5: Emerald-Tiled Restroom (x: -16..-8, z: 4..14, height: 3.8 m)
 *   Glossy emerald square ceramic wall tiles, cream marble floor, 3 white
 *   ceramic toilets in stalls, sinks, wooden towel bench stacked with white
 *   towels, blue laundry cart, wooden broom & fire extinguisher.
 * - Room 6: Industrial Commercial Kitchen (x: -16..-8, z: -16..-1, height: 3.8 m)
 *   Cool-grey embossed square tile walls, teal-blue hexagonal mosaic floor,
 *   stainless steel prep counters, metal shelving racks stacked with marbled
 *   red beef cuts (steam_5), grey propane gas cylinders, white ceramic plate
 *   stacks, wine bottles & black trash bags.
 */
export function buildServiceRooms(b: Builder) {
  const { block, wallX, wallZ, table } = b;

  // ==================== ROOM 5: EMERALD RESTROOM ====================
  const emeraldWall = {
    upper: { color: 0xe6eae8, finish: "plaster" as const },
    lower: { color: 0xffffff, finish: "tile_emerald" as const },
    dado: 1.85,
  };
  const emeraldFull: Paint = { color: 0xffffff, finish: "tile_emerald" };
  const marbleFloor: Paint = { color: 0xf4eee0, finish: "marble" };
  const whitePorcelain: Paint = { color: 0xf4f6f8, finish: "marble" };
  const woodBench: Paint = { color: 0x623b22, finish: "wood" };
  const towelWhite: Paint = { color: 0xf0f2f4, finish: "fabric", shape: "sack" };
  const cartBlue: Paint = { color: 0x1d4e9e, finish: "fabric" };

  block(-12, 9.0, 8.0, 10.0, 0.04, marbleFloor, -0.04);
  block(-12, 9.0, 8.0, 10.0, 0.2, { color: 0xdce2e0, finish: "plaster" }, 3.8);

  // Interior walls of Restroom (east wall x = -8 separates Library up to Library ceiling 4.4 m)
  wallZ(-8, 4, 14, 4.4, emeraldWall);
  wallZ(-15.88, 4, 14, 3.8, emeraldWall, [], 0.08);
  wallX(13.88, -16, -8, 3.8, emeraldWall, [], 0.08);

  // 3 tiled toilet stalls along south wall (z = 11.4..13.8)
  for (const sx of [-13.6, -11.4, -9.4]) {
    wallZ(sx, 11.5, 13.8, 2.35, emeraldFull, [], 0.16);
  }
  for (const tx of [-14.7, -12.5, -10.4]) {
    block(tx, 13.1, 0.56, 0.72, 0.92, { color: 0xffffff, model: "toilet" });
  }

  // Sinks & mirror counter along west wall
  for (const sz of [6.4, 8.6]) {
    block(-15.35, sz, 0.85, 1.3, 0.88, whitePorcelain);
    block(-15.72, sz, 0.12, 0.95, 1.15, {
      color: 0xffffff,
      model: "mansion/mirror",
      yaw: Math.PI / 2,
    }, 1.35);
  }

  // Long wooden towel bench piled high with white folded towels (sb_3/4!)
  table(-10.2, 8.4, 1.25, 2.6, 0.62, woodBench);
  for (const dz of [-0.72, 0, 0.72]) {
    for (let k = 0; k < 5; k++) {
      block(
        -10.2,
        8.4 + dz,
        0.66,
        0.58,
        0.13,
        towelWhite,
        0.62 + k * 0.13,
      );
    }
  }

  // Blue laundry cart, broom & fire extinguisher
  block(-9.0, 5.4, 0.95, 0.74, 0.88, cartBlue, 0.1);
  block(-14.6, 4.9, 0.35, 0.35, 1.48, {
    color: 0xffffff,
    model: "mansion/broom",
    yaw: 0.4,
  });
  block(-8.7, 10.6, 0.34, 0.34, 0.78, {
    color: 0xffffff,
    model: "mansion/fire_extinguisher",
  });

  // ==================== ROOM 6: INDUSTRIAL KITCHEN ====================
  const kitchenTile: Paint = { color: 0xffffff, finish: "tile_kitchen" };
  const hexBlue: Paint = { color: 0xffffff, finish: "hex_blue" };
  const steel: Paint = { color: 0x8d979e, finish: "metal" };
  const darkSteel: Paint = { color: 0x262b30, finish: "metal" };
  const beef: Paint = { color: 0xa62c2b, finish: "fabric", shape: "sack" };
  const fatMarble: Paint = { color: 0xeadcd8, finish: "fabric", shape: "sack" };

  block(-12, -8.5, 8.0, 15.0, 0.04, hexBlue, -0.04);
  block(-12, -8.5, 8.0, 15.0, 0.2, { color: 0x7a8286, finish: "concrete_raw" }, 3.8);

  // Embossed kitchen tile cladding on west & north outer walls + interior divider pillar
  wallZ(-15.88, -16, -1, 3.8, kitchenTile, [], 0.08);
  wallX(-15.88, -16, -8, 3.8, kitchenTile, [], 0.08);
  // Central tiled structural column creating tight kitchen sightlines (sb_5!)
  block(-11.8, -8.4, 1.15, 1.15, 3.8, kitchenTile);

  // Dark metal shelving racks stacked with marbled red beef cuts (steam_5 signature hiding spot!)
  for (const rz of [-13.4, -10.8, -4.6]) {
    // Open metal rack frame: 4 corner posts + 3 shelves (clear space to curl/crouch beside beef!)
    const rx = -14.7;
    for (const sx of [-0.52, 0.52])
      for (const sz of [-1.02, 1.02])
        block(rx + sx, rz + sz, 0.08, 0.08, 2.05, darkSteel);
    for (const sy of [0.22, 0.96, 1.72])
      block(rx, rz, 1.12, 2.1, 0.06, darkSteel, sy);
    // Marbled beef slabs stacked on bottom & middle shelves (leaving one side slot open to hide!)
    for (const [dy, dz] of [
      [0.28, -0.52],
      [0.28, 0.08],
      [0.58, -0.25],
      [1.02, -0.45],
      [1.02, 0.25],
      [1.32, -0.15],
    ]) {
      block(rx, rz + dz, 0.62, 0.48, 0.28, beef, dy);
      block(rx + 0.29, rz + dz, 0.06, 0.36, 0.16, fatMarble, dy + 0.05);
    }
  }

  // Grey propane gas cylinders right next to the meat racks (steam_5!)
  for (const [px, pz] of [
    [-14.6, -15.1],
    [-13.8, -15.1],
    [-14.6, -2.4],
  ]) {
    block(px, pz, 0.54, 0.54, 1.12, {
      color: 0xffffff,
      model: "mansion/propane_tank",
    });
  }

  // Stainless steel commercial prep counters (open crawl space underneath!)
  for (const [cx, cz] of [
    [-10.4, -13.6],
    [-10.4, -5.8],
  ]) {
    table(cx, cz, 2.3, 1.15, 0.92, steel);
    // Stack of white ceramic plates + large stainless stockpot
    for (let k = 0; k < 6; k++)
      block(
        cx - 0.65,
        cz,
        0.48,
        0.48,
        0.045,
        { ...whitePorcelain, shape: "column" },
        0.92 + k * 0.05,
      );
    block(cx + 0.55, cz, 0.52, 0.52, 0.46, { ...steel, shape: "barrel" }, 0.92);
  }

  // Wine bottles on prep bench & black trash bags near north-west corner
  block(-10.0, -13.6, 0.46, 0.46, 0.42, {
    color: 0xffffff,
    model: "mansion/wine_bottles",
  }, 0.92);
  for (const [tx, tz, yaw] of [
    [-12.2, -15.0, 0.2],
    [-11.2, -15.2, 1.1],
    [-13.4, -2.0, -0.5],
  ]) {
    block(tx, tz, 0.72, 0.72, 0.78, {
      color: 0xffffff,
      model: "mansion/trashbag",
      yaw,
    });
  }
}
