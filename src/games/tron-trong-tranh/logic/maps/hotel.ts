import { builder, type Paint } from "./builder";
import {
  balloonPillars,
  buildLobbyAndWings,
  carts,
  giantPenguin,
  penguinPlushies,
} from "./hotel/lobby-wings";
import {
  buildSuitesAndBath,
  suitePlushies,
  suites,
} from "./hotel/suites-bath";

export {
  balloonPillars,
  carts,
  giantPenguin,
  penguinPlushies,
  suitePlushies,
  suites,
};

export const hotelSize = {
  left: -16,
  right: 16,
  front: -19,
  back: 15,
  height: 8.0,
};

/**
 * Compact 32 x 34 m Royal-Blue & Mahogany "Penguin Hotel" (Khách sạn cánh cụt)
 * matching the original Meccha Chameleon Penguin Hotel:
 * - Glossy navy-blue & white checkered marble floors + royal-blue damask wallpaper
 * - Giant fuzzy royal-blue Penguin statue centerpiece ringed by red velvet ropes
 * - Twin mahogany staircases rising to the 2nd-floor Mezzanine Balcony ("Ban công lễ tân")
 * - Deep grey sofas topped with colorful plump Penguin Plushies (red/blue/green/yellow)
 * - Blue-and-yellow party balloon columns, party bunting & royal-blue vases
 * - 3 blue-and-white striped guest suites with round penguin rugs + Burgundy-tiled bath
 */
export function hotel() {
  const b = builder();
  const { left, right, front, back, height } = hotelSize;
  const floor: Paint = { color: 0xffffff, finish: "checker_navy" };
  const wall = {
    upper: { color: 0xffffff, finish: "hotel_blue" } satisfies Paint,
    lower: { color: 0xffffff, finish: "mahogany" } satisfies Paint,
    dado: 1.15,
  };
  const ceiling: Paint = { color: 0x3b2214, finish: "mahogany" };

  // Recessed subfloor at y = -0.24..-0.04 so every room's floor slab finishes cleanly at exact y = 0.000
  b.block(0, -2, right - left + 0.4, back - front + 0.4, 0.2, floor, -0.24);
  // Glossy navy-and-white checkered floor across Grand Lobby, East Wing & Checkered Corridor
  b.block(3.6, -8.25, 24.8, 21.5, 0.04, floor, -0.04);
  b.block(0, 4.05, 32.0, 3.1, 0.04, floor, -0.04);
  b.block(0, -2, right - left + 0.4, back - front + 0.4, 0.2, ceiling, height);
  for (const x of [left - 0.1, right + 0.1]) {
    b.wallZ(x, front - 0.1, back + 0.1, height, wall, [], 0.2);
  }
  for (const z of [front - 0.1, back + 0.1]) {
    b.wallX(z, left - 0.1, right + 0.1, height, wall, [], 0.2);
  }

  // Exact z = -5 lineup partition dressed in royal-blue hotel damask & mahogany trim
  b.lineup(3.2, wall);

  buildLobbyAndWings(b, height);
  buildSuitesAndBath(b);
  return b.blocks;
}
