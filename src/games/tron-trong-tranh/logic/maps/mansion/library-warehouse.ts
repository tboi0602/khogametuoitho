import type { Builder, Paint } from "../builder";

/**
 * Rooms 7 & 8:
 * - Room 7: Grand Oak Library (x: -8..4, z: 4..14, height: 4.2 m)
 *   Warm amber oak paneling, fluted wooden pillars, glossy dark plank floor,
 *   floor-to-ceiling wooden bookshelves, giant central antique standing globe,
 *   long reading tables with green banker's lamps, marble bust display table,
 *   library ladder & leather armchair.
 * - Room 8: Brick Storage Warehouse (x: 4..16, z: 4..14, height: 4.4 m)
 *   Exposed aged red brick walls, raw grey concrete floor, iconic recessed
 *   concrete wall alcoves/shelves (steam_2 — sized for horizontal hiding!),
 *   bronze & white rearing horse statues, stacked giant wooden cable spools
 *   wound with green hose (sb_10), green industrial dumpster + trash bags,
 *   shipping pallets, metal racks with cardboard boxes & red oil barrels.
 */
export function buildLibraryAndWarehouse(b: Builder) {
  const { block, wallX, wallZ, table } = b;

  // ==================== ROOM 7: GRAND OAK LIBRARY ====================
  const oakWall: Paint = { color: 0x8b552c, finish: "wood" };
  const darkPlank: Paint = { color: 0x4b2a19, finish: "wood" };
  const pillarOak: Paint = { color: 0x9b6232, finish: "wood" };
  const brass: Paint = { color: 0xe3b14d, finish: "brass" };
  const bankerGreen: Paint = { color: 0x269c42, finish: "grain" };
  const globeCream: Paint = { color: 0xdec89c, finish: "marble", shape: "sack" };

  block(-2, 9.0, 12.0, 10.0, 0.04, darkPlank, -0.04);
  block(-2, 9.0, 12.0, 10.0, 0.2, { color: 0x5c361d, finish: "wood" }, 4.2);

  // East wall dividing Library & Brick Warehouse up to Warehouse ceiling 4.6 m (doorway at z = 8.5)
  wallZ(4, 4, 14, 4.6, oakWall, [{ at: 8.5, width: 2.3, top: 2.75 }]);
  // South oak paneling
  wallX(13.88, -8, 4, 4.2, oakWall, [], 0.08);

  // Fluted square wooden columns symmetrically framing the central antique globe
  for (const [px, pz] of [
    [-3.6, 6.4],
    [-0.4, 6.4],
    [-3.6, 11.4],
    [-0.4, 11.4],
  ]) {
    block(px, pz, 0.72, 0.72, 0.38, darkPlank);
    block(px, pz, 0.56, 0.56, 3.5, pillarOak, 0.38);
    block(px, pz, 0.74, 0.74, 0.32, darkPlank, 3.88);
  }

  // Floor-to-ceiling wooden bookshelves (Poly Haven CC0 GLBs matched 1:1 to wall orientation)
  for (const [bx, bz, bw, bd, yaw] of [
    [-7.3, 6.8, 0.78, 2.2, Math.PI / 2],
    [-7.3, 9.6, 0.78, 2.2, Math.PI / 2],
    [-7.3, 12.4, 0.78, 2.2, Math.PI / 2],
    [-5.8, 13.4, 2.2, 0.78, Math.PI],
    [1.8, 13.4, 2.2, 0.78, Math.PI],
    [3.2, 5.8, 0.78, 2.2, -Math.PI / 2],
    [3.2, 11.8, 0.78, 2.2, -Math.PI / 2],
  ]) {
    block(bx, bz, bw, bd, 3.1, {
      color: 0xffffff,
      model: "mansion/bookshelf",
      yaw,
    });
  }

  // Giant Antique Standing Globe centerpiece (sb_7 / sb_8!)
  block(-2.0, 9.0, 1.05, 1.05, 0.42, darkPlank);
  block(-2.0, 9.0, 0.24, 0.24, 0.45, { ...brass, shape: "column" }, 0.42);
  block(-2.0, 9.0, 1.18, 1.18, 1.18, globeCream, 0.86);

  // Long reading tables (crawl space underneath!) with green banker's lamps & chairs
  for (const tx of [-5.2, 1.2]) {
    table(tx, 8.8, 1.25, 3.4, 0.84, darkPlank);
    // Iconic green banker's desk lamps
    for (const lz of [7.9, 9.7]) {
      block(tx, lz, 0.22, 0.22, 0.34, { ...brass, shape: "column" }, 0.84);
      block(tx, lz, 0.32, 0.22, 0.14, bankerGreen, 1.18);
    }
    // Chairs beside tables
    for (const cz of [7.8, 9.8]) {
      block(tx + (tx < 0 ? 0.98 : -0.98), cz, 0.56, 0.56, 1.0, {
        color: 0xffffff,
        model: "mansion/dining_chair",
        yaw: tx < 0 ? -Math.PI / 2 : Math.PI / 2,
      });
    }
  }

  // Display side table with 3 white marble bust sculptures (sb_7/8!)
  table(-2.0, 12.8, 3.4, 0.95, 0.88, darkPlank);
  for (const [bx, yaw] of [
    [-3.1, 0.2],
    [-2.0, 0],
    [-0.9, -0.2],
  ]) {
    block(bx, 12.8, 0.52, 0.48, 0.72, {
      color: 0xffffff,
      model: "mansion/marble_bust",
      yaw,
    }, 0.88);
  }

  // Wooden library ladder & armchair
  block(-6.1, 5.2, 0.72, 0.52, 2.2, {
    color: 0xffffff,
    model: "mansion/ladder",
    yaw: 0.4,
  });
  block(2.1, 5.4, 1.05, 0.98, 1.05, {
    color: 0xffffff,
    model: "mansion/armchair",
    yaw: -Math.PI / 4,
  });

  // ==================== ROOM 8: BRICK STORAGE WAREHOUSE ====================
  const brickAged: Paint = { color: 0xffffff, finish: "brick_aged" };
  const concreteFloor: Paint = { color: 0xffffff, finish: "concrete_raw" };
  const concreteBeam: Paint = { color: 0x7b7e7c, finish: "concrete_raw" };
  const spoolWood: Paint = { color: 0x9c6e42, finish: "wood", shape: "column" };
  const hoseGreen: Paint = { color: 0x1e8f38, finish: "grain", shape: "barrel" };
  const dumpsterGreen: Paint = { color: 0x1a7838, finish: "metal" };
  const palletWood: Paint = { color: 0x9e7448, finish: "crate" };

  block(10, 9.0, 12.0, 10.0, 0.04, concreteFloor, -0.04);
  block(10, 9.0, 12.0, 10.0, 0.2, { color: 0x4c4f52, finish: "concrete_raw" }, 4.4);

  // Aged red brick interior cladding on east & south outer walls
  wallZ(15.88, 4, 14, 4.4, brickAged, [], 0.08);
  wallX(13.88, 4, 16, 4.4, brickAged, [], 0.08);

  // Concrete structural column in warehouse centre (sb_10!)
  block(10.0, 8.8, 0.78, 0.78, 4.4, concreteBeam);

  // --- ICONIC RECESSED CONCRETE WALL ALCOVES ON EAST BRICK WALL (steam_2!) ---
  // Horizontal concrete beams at y = 1.25 and y = 2.05 divided by concrete vertical piers
  // leaving deep 1.75 m wide x 0.65 m tall brick-backed niches where a 1.48 m hider lies flat!
  block(15.46, 9.6, 0.76, 7.8, 0.24, concreteBeam, 1.15);
  block(15.46, 9.6, 0.76, 7.8, 0.28, concreteBeam, 2.15);
  for (const pz of [5.9, 7.85, 9.8, 11.75, 13.4]) {
    block(15.5, pz, 0.68, 0.26, 2.6, concreteBeam, 0);
  }

  // Bronze & white marble rearing horse statues on wooden pedestals in Warehouse (steam_2!)
  block(13.6, 11.8, 0.9, 1.05, 0.62, palletWood);
  block(13.6, 11.8, 0.74, 1.08, 1.55, {
    color: 0xffffff,
    model: "mansion/horse_statue",
    variant: "bronze",
    yaw: -Math.PI * 0.75,
  }, 0.62);
  block(13.8, 6.9, 0.85, 0.95, 0.45, palletWood);
  block(13.8, 6.9, 0.72, 1.05, 1.48, {
    color: 0xffffff,
    model: "mansion/horse_statue",
    variant: "marble_white",
    yaw: -Math.PI / 2,
  }, 0.45);

  // Giant wooden cable spools wound with green hose (sb_10/11 — stepped & climbable!)
  const spool = (x: number, z: number, r: number, h: number, baseY = 0) => {
    block(x, z, r * 2, r * 2, 0.1, spoolWood, baseY);
    block(x, z, r * 1.38, r * 1.38, h - 0.2, hoseGreen, baseY + 0.1);
    block(x, z, r * 2, r * 2, 0.1, spoolWood, baseY + h - 0.1);
  };
  spool(9.0, 11.4, 0.92, 0.88, 0);
  spool(9.0, 11.4, 0.82, 0.78, 0.88);
  spool(11.1, 10.7, 0.72, 0.72, 0);

  // Green industrial dumpster & clustered black trash bags (sb_9!)
  block(6.2, 12.6, 2.2, 1.45, 1.25, dumpsterGreen);
  block(6.2, 12.6, 2.26, 1.5, 0.14, { color: 0x222628, finish: "metal" }, 1.25);
  for (const [tx, tz, yaw] of [
    [4.8, 11.8, 0.3],
    [5.2, 11.0, 1.2],
    [7.6, 12.8, -0.6],
    [7.9, 12.0, 0.8],
  ]) {
    block(tx, tz, 0.72, 0.72, 0.78, {
      color: 0xffffff,
      model: "mansion/trashbag",
      yaw,
    });
  }

  // Shipping pallets & stacked cardboard boxes + metal warehouse rack + red barrels
  block(10.6, 6.2, 1.6, 1.4, 0.2, palletWood);
  for (const [bx, bz, by, yaw] of [
    [10.2, 5.9, 0.2, 0.06],
    [11.0, 5.9, 0.2, -0.05],
    [10.2, 6.6, 0.2, 0.1],
    [11.0, 6.6, 0.2, 0.02],
    [10.6, 6.25, 0.92, 0.18],
  ]) {
    block(bx, bz, 0.74, 0.74, 0.72, {
      color: 0xffffff,
      model: "mansion/cardboard_box",
      yaw,
    }, by);
  }
  block(5.2, 6.4, 1.15, 2.4, 2.15, {
    color: 0xffffff,
    model: "mansion/metal_rack",
    yaw: Math.PI / 2,
  });
  for (const [rx, rz] of [
    [4.9, 10.2],
    [12.4, 13.0],
  ]) {
    block(rx, rz, 0.76, 0.76, 1.08, {
      color: 0x992622,
      model: "mansion/barrel",
    });
  }
  block(11.6, 13.1, 0.54, 0.54, 1.12, {
    color: 0xffffff,
    model: "mansion/propane_tank",
  });
  // Giant leaning spoked iron wheel collision hull (visual rendered in decor.ts)
  block(14.3, 13.52, 1.64, 0.22, 1.66, { color: 0, finish: "boundary" });
}
