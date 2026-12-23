import { builder, type Paint } from "./builder";
import {
  buildLevelZero,
  coatRacks,
  roadSigns,
  romanColumns,
  vending,
} from "./backrooms/level-zero";
import {
  buildBackroomsSubzones,
  poolArea,
  poolToys,
  schoolDesks,
} from "./backrooms/subzones";

export {
  coatRacks,
  poolArea,
  poolToys,
  roadSigns,
  romanColumns,
  schoolDesks,
  vending,
};

export const backroomsSize = {
  left: -16,
  right: 16,
  front: -16,
  back: 18,
  height: 3.8,
};

/**
 * Compact 32 x 34 m Surreal "Backrooms" matching the original Meccha Chameleon Backrooms:
 * 1. Level 0 Yellow Hall: damp ochre wallpaper, beige carpet, orange-wood-capped half-walls,
 *    white Roman columns with fake sky windows, pine dressers, bentwood coat racks, stacked
 *    wooden chairs, road sign piles, dark blue sofa, red washing machine & vending machines
 * 2. White-Tiled Poolrooms: glossy white tiles, luminous turquoise pool, wooden bridges,
 *    blue water slide & floating beach balls
 * 3. Dark Classroom: eerie dim schoolroom with green chalkboard & crawlable blue desks
 * 4. Level ! Red-Blue Emergency Corridor: crimson emergency lights, crawlable hospital gurneys & EXITs
 */
export function backrooms() {
  const b = builder();
  const { left, right, front, back, height } = backroomsSize;
  const carpet: Paint = { color: 0xffffff, finish: "backrooms_carpet" };
  const wallYellow: Paint = { color: 0xffffff, finish: "backrooms_wall" };
  const ceilingTile: Paint = { color: 0xe6e1cc, finish: "plaster" };

  // Recessed subfloor at y = -0.24..-0.04 so each zone's floor sits cleanly at exact y = 0.000
  b.block(0, 1, right - left + 0.4, back - front + 0.4, 0.2, carpet, -0.24);
  // Level 0 moist beige-yellow carpet floor (x = -16..11.5, z = -16..6)
  b.block(-2.25, -5.0, 27.5, 22.0, 0.04, carpet, -0.04);
  b.block(0, 1, right - left + 0.4, back - front + 0.4, 0.2, ceilingTile, height);
  for (const x of [left - 0.1, right + 0.1]) {
    b.box(x, height / 2, 1, 0.2, height, back - front + 0.4, wallYellow);
  }
  for (const z of [front - 0.1, back + 0.1]) {
    b.box(0, height / 2, z, right - left + 0.4, height, 0.2, wallYellow);
  }

  // Exact z = -5 lineup yellow wallpaper wall
  b.lineup(height, wallYellow);

  buildLevelZero(b, height);
  buildBackroomsSubzones(b, height);
  return b.blocks;
}
