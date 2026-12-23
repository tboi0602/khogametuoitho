import { builder, type Paint } from "./builder";
import {
  buildBanquetHall,
  stairX,
  stairZ,
  balconyY,
} from "./mansion/banquet-hall";
import {
  buildCorridor,
  laundryStairX,
  laundryStairZ,
} from "./mansion/corridor";
import { buildLaundry } from "./mansion/laundry";
import {
  buildParlor,
  parlorLoftY,
  parlorStairX,
  parlorStairZ,
} from "./mansion/parlor";
import { buildServiceRooms } from "./mansion/service-rooms";
import { buildLibraryAndWarehouse } from "./mansion/library-warehouse";

export {
  stairX,
  stairZ,
  balconyY,
  laundryStairX,
  laundryStairZ,
  parlorLoftY,
  parlorStairX,
  parlorStairZ,
};

export const mansionSize = {
  left: -16,
  right: 16,
  front: -16,
  back: 14,
  height: 7.8,
};

/**
 * Compact 32 x 30 m Hide-and-Seek Mansion matching the original 8-room layout:
 * 1. Grand Banquet Hall + Mezzanine Balcony (mahogany, 3 chandeliers, 1 staircase, piano, horses)
 * 2. Green Damask Corridor (checker marble floor, vases, benches, bunting, floor balloons)
 * 3. Upper Red Damask Laundry Room (washers, towel tables, clotheslines, cardboard corner)
 * 4. Blue Damask Parlor + Loft (herringbone parquet, coat rack, ladder, armchairs)
 * 5. Emerald-Tiled Restroom (3 stalls, sinks, towel bench)
 * 6. Industrial Commercial Kitchen (embossed tiles, blue hex floor, meat racks, propane tanks)
 * 7. Grand Oak Library (bookshelves, giant globe, reading tables with green lamps, marble busts)
 * 8. Brick Storage Warehouse (recessed brick wall alcoves, horse statues, green cable spools, dumpster)
 */
export function mansion() {
  const b = builder();
  const { left, right, front, back, height } = mansionSize;
  const outerWall: Paint = { color: 0xffffff, finish: "mahogany" };
  const baseFloor: Paint = { color: 0xffffff, finish: "marble_dot" };
  const outerCeiling: Paint = { color: 0x3b2318, finish: "wood" };

  // Recessed subfloor at y = -0.24..-0.04 so every room's floor slab finishes cleanly at exact y = 0.000
  b.block(0, -1, right - left + 0.4, back - front + 0.4, 0.2, baseFloor, -0.24);
  b.block(0, -1, right - left + 0.4, back - front + 0.4, 0.2, outerCeiling, height);
  for (const x of [left - 0.1, right + 0.1])
    b.box(x, height / 2, -1, 0.2, height, back - front + 0.4, outerWall);
  for (const z of [front - 0.1, back + 0.1])
    b.box(0, height / 2, z, right - left + 0.4, height, 0.2, outerWall);

  buildBanquetHall(b);
  buildCorridor(b);
  buildLaundry(b);
  buildParlor(b);
  buildServiceRooms(b);
  buildLibraryAndWarehouse(b);
  return b.blocks;
}
