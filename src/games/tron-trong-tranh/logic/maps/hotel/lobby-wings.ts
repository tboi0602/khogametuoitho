import type { Builder, Paint } from "../builder";

export const giantPenguin = { x: 0, z: -11.4, pedestalR: 1.65, pedestalH: 0.56 };

/** Colorful plump penguin plushies: [x, z, y, yaw, colorHex, scale]. */
export const penguinPlushies: ReadonlyArray<[number, number, number, number, number, number]> = [
  // Grand Lobby grey sofas (viral hiding spots matching orig-hotel.jpg!)
  [-3.2, -1.65, 0.72, 0.15, 0xc82626, 1.05], // Red plushie on west sofa
  [-4.35, -1.65, 0.72, 0.4, 0x1e4fc4, 0.92], // Blue plushie beside it
  [3.35, -1.65, 0.72, -0.25, 0x229e44, 1.05], // Green plushie on east sofa
  [4.35, -1.65, 0.72, -0.1, 0xe8b520, 0.88], // Yellow plushie beside it
  [-3.8, -7.25, 0.72, 0.2, 0x1e4fc4, 1.0], // Blue plushie on north-west sofa
  [3.8, -7.25, 0.72, -0.2, 0xc82626, 1.0], // Red plushie on north-east sofa
  // West Reception Lounge sofa & table
  [-12.2, -6.2, 0.72, 1.4, 0x229e44, 0.95],
  [-12.2, -7.1, 0.72, 1.7, 0xc82626, 0.85],
  // Mezzanine Balcony lookout plushies
  [-2.6, -16.8, 3.6, 0.1, 0x1e4fc4, 1.0],
  [2.6, -16.8, 3.6, -0.1, 0xe8b520, 1.0],
  // East Luggage Room bellhop penguin
  [12.0, -5.2, 0, -1.2, 0x1f2836, 1.1],
];

/** Blue & yellow party balloon pillar coordinates: [x, z, baseY]. */
export const balloonPillars: ReadonlyArray<[number, number, number]> = [
  [-5.1, -16.3, 3.6],
  [5.1, -16.3, 3.6],
  [-7.2, -6.2, 0],
  [7.2, -6.2, 0],
  [-9.8, -14.8, 0],
  [14.8, -14.8, 0],
  [14.8, -1.2, 0],
];

/** Gold bellhop luggage carts: [x, z]. */
export const carts: ReadonlyArray<[number, number]> = [
  [11.2, -10.8],
  [13.8, -15.2],
  [13.4, -4.4],
];

const hotelBlue: Paint = { color: 0xffffff, finish: "hotel_blue" };
const mahogany: Paint = { color: 0xffffff, finish: "mahogany" };
const parquet: Paint = { color: 0xffffff, finish: "parquet" };
const marble: Paint = { color: 0xf6f6f2, finish: "plaster" };
const gold: Paint = { color: 0xdfb24c, finish: "brass" };
const sofaGrey: Paint = { color: 0x768594, finish: "fabric" };
const sofaDark: Paint = { color: 0x454e59, finish: "wood" };
const velvetRed: Paint = { color: 0xa61f30, finish: "fabric" };
const wallPair = { upper: hotelBlue, lower: mahogany, dado: 1.15 };
const door = (at: number) => ({ at, width: 2.7, top: 3.1 });

/**
 * North Grand Penguin Lobby + Mezzanine Balcony ("Ban công lễ tân"),
 * West Check-in Reception & Lounge, and East Bellhop Luggage Room.
 */
export function buildLobbyAndWings(b: Builder, height: number) {
  const { block, wallZ, table, stairs } = b;

  // --- 1. Mezzanine Back Wall Mouldings (exact geometry preserved for camera-clearance.test.ts) ---
  for (const x of [-7.6, -3.8, 0, 3.8, 7.6]) {
    block(x, -18.9, 3.76, 0.18, 4.2, { color: 0x1e4080, finish: "hotel_blue" }, 3.6);
    for (const dx of [-1, 0, 1]) {
      block(x + dx, -18.77, 0.06, 0.08, 4.0, gold, 3.72);
    }
  }

  // --- 2. Wing Partition Walls & Double-Height Lobby Columns ---
  for (const s of [-1, 1]) {
    wallZ(8.8 * s, -19, 2.5, height, wallPair, [door(-11.4), door(-1.6)]);
    // Wing upper ceiling slab at y = 4.2
    block(12.4 * s, -8.25, 7.2, 21.5, 0.22, mahogany, 4.15);
    // Classical white marble engaged pilasters flush into wing walls (clear of doorways & stair lanes!)
    for (const z of [-17.6, -5.0, 1.4]) {
      block(8.55 * s, z, 0.68, 0.68, height - 0.5, { ...marble, shape: "column" }, 0.25);
      for (const y of [0, 3.45, height - 0.35]) {
        block(8.55 * s, z, 0.78, 0.78, 0.26, { ...gold, shape: "column" }, y);
      }
    }
    // Twin grand mahogany staircases at x = ±6.5 rising from z = -8.7 to z = -15.9 (exact y = 3.6!)
    // Width 2.16 m leaves a clear 1.12 m wide walk-through lane beside the ±8.8 wing wall!
    stairs(6.5 * s, -8.7, 2.16, 18, 0.2, 0.4, -1, mahogany);
  }

  // --- 3. Mezzanine Balcony ("Ban công lễ tân", y = 3.6 m) ---
  block(0, -17.45, 17.6, 3.1, 0.22, mahogany, 3.38);
  // Wooden railing top & corner newel posts (open at x = ±6.5 stair landings)
  block(0, -15.94, 9.8, 0.14, 0.12, mahogany, 4.46);
  for (let x = -4.8; x <= 4.8; x += 1.2) {
    block(x, -15.94, 0.08, 0.08, 0.88, mahogany, 3.6);
  }
  // Mezzanine plush seating & royal-blue vases (keep x = ±3.8..4.3 clear along back panels)
  for (const s of [-1, 1]) {
    block(2.4 * s, -17.9, 1.05, 1.05, 1.02, {
      color: 0xffffff,
      model: "mansion/armchair",
      yaw: s * 0.2,
    }, 3.6);
    block(1.05 * s, -18.15, 0.58, 0.58, 1.16, {
      color: 0x224aa8,
      model: "mansion/vase",
    }, 3.6);
  }

  // --- 4. Giant Fuzzy Royal-Blue Penguin Centerpiece Pedestal ---
  const { x: px, z: pz, pedestalR: pr, pedestalH: ph } = giantPenguin;
  block(px, pz, pr * 2, pr * 2, ph, { ...marble, shape: "column" });
  block(px, pz, pr * 2 + 0.18, pr * 2 + 0.18, 0.14, { ...mahogany, shape: "column" });
  // Layered climbable collision hulls for giant penguin torso, head, outstretched flippers,
  // orange webbed feet and beak (matching exact buildPenguinMesh scale = 3.45 in penguins.ts)
  const propCol: Paint = { color: 0, finish: "boundary", shape: "column" };
  const propBox: Paint = { color: 0, finish: "boundary" };
  block(px, pz, 2.38, 2.28, 2.45, propCol, ph);
  block(px, pz, 1.48, 1.48, 1.2, propCol, ph + 2.45);
  for (const s of [-1, 1]) {
    // 3 stepped blocks tracing each 41° outstretched blue flipper (local s*0.34, y=0.48, scale 3.45)
    block(px + s * 1.18, pz + 0.1, 0.52, 0.52, 0.62, propBox, ph + 1.56);
    block(px + s * 1.42, pz + 0.1, 0.52, 0.52, 0.56, propBox, ph + 1.22);
    block(px + s * 1.62, pz + 0.1, 0.44, 0.48, 0.48, propBox, ph + 0.94);
    // Protruding orange webbed feet on the pedestal
    block(px + s * 0.52, pz + 0.48, 0.64, 1.08, 0.28, propBox, ph);
  }
  // Open orange beak protruding forward on the head
  block(px, pz + 0.86, 0.46, 0.66, 0.56, propBox, ph + 2.5);
  // Octagonal brass stanchion posts ringing the centerpiece (visual poles & ropes in fixtures.ts)
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8 + Math.PI / 8;
    block(px + Math.cos(a) * 2.48, pz + Math.sin(a) * 2.48, 0.24, 0.24, 0.98, propCol);
  }
  // Solid climbable columns matching full 0.86 m outer balloon span for all 7 balloon pillars
  for (const [bx, bz, by] of balloonPillars) {
    block(bx, bz, 0.86, 0.86, 2.45, propCol, by);
  }
  // Solid climbable hulls for all 11 lobby/reception/mezzanine/luggage penguin plushies
  for (const [qx, qz, qy, , , qScale] of penguinPlushies) {
    block(qx, qz, 0.58 * qScale, 0.56 * qScale, 0.86 * qScale, propCol, qy);
  }
  // Stacked cylinder pillow/towel piles beside lobby & reception sofas (penguins.ts)
  for (const [sx, sz] of [
    [-5.55, -1.65],
    [5.55, -1.65],
    [-12.2, -4.8],
  ]) {
    block(sx, sz, 0.68, 0.68, 0.52, propCol);
  }

  // --- 5. Grand Lobby Deep Slate-Grey Sofas (Crawlable Underneath + Penguin Plushies on Top!) ---
  for (const s of [-1, 1]) {
    for (const z of [-7.2, -1.6]) {
      // Crawlable sofa frame (leg clearance ~0.50 m, total seat height 0.72 m)
      table(3.8 * s, z, 2.75, 1.08, 0.5, sofaDark);
      block(3.8 * s, z, 2.8, 1.06, 0.22, { ...sofaGrey, shape: "sack" }, 0.5);
      block(3.8 * s, z - 0.44, 2.82, 0.24, 0.84, { ...sofaGrey, shape: "sack" }, 0.58);
      for (const dx of [-1.28, 1.28]) {
        block(3.8 * s + dx, z, 0.24, 1.04, 0.46, { ...sofaGrey, shape: "sack" }, 0.56);
      }
    }
    // Tall royal-blue ceramic floor vases flanking lobby sides (clear of staircases & doorways)
    block(4.8 * s, -14.0, 0.72, 0.72, 1.38, {
      color: 0x2048a8,
      model: "mansion/vase",
    });
    block(6.2 * s, 1.4, 0.72, 0.72, 1.38, {
      color: 0x2048a8,
      model: "mansion/vase",
    });
  }

  // --- 6. West Wing: Check-in Reception & Plush Lounge ---
  // Warm herringbone parquet floor flush at exact y = 0.000
  block(-12.4, -8.25, 7.1, 21.4, 0.04, parquet, -0.04);
  // Check-in reception counter with marble top & brass trim
  block(-12.4, -15.6, 5.8, 0.92, 1.08, mahogany);
  block(-12.4, -15.6, 6.0, 1.08, 0.1, marble, 1.08);
  // Key-cubby credenza against north reception wall
  block(-12.4, -18.3, 4.4, 0.65, 1.95, {
    color: 0xffffff,
    model: "mansion/bookshelf",
  });
  // West Lounge grey sofa facing east + round coffee tables & armchairs
  table(-12.2, -6.6, 1.08, 2.65, 0.5, sofaDark);
  block(-12.2, -6.6, 1.06, 2.7, 0.22, { ...sofaGrey, shape: "sack" }, 0.5);
  block(-12.64, -6.6, 0.24, 2.72, 0.84, { ...sofaGrey, shape: "sack" }, 0.58);
  for (const z of [-10.6, -2.4]) {
    block(-12.2, z, 1.25, 1.25, 0.76, {
      color: 0xffffff,
      model: "mansion/round_table",
    });
    block(-14.3, z, 1.05, 1.05, 1.02, {
      color: 0xffffff,
      model: "mansion/armchair",
      yaw: Math.PI / 2,
    });
  }
  block(-15.1, -12.6, 0.72, 0.72, 1.35, {
    color: 0x2048a8,
    model: "mansion/vase",
  });
  block(-15.1, 1.2, 0.42, 0.42, 0.88, {
    color: 0xffffff,
    model: "mansion/fire_extinguisher",
  });

  // --- 7. East Wing: Bellhop Luggage Room & Party Storage ---
  for (const [cx, cz] of carts) {
    block(cx, cz, 2.15, 1.15, 0.22, velvetRed, 0.24);
    for (const dx of [-0.96, 0.96]) {
      block(cx + dx, cz, 0.1, 0.1, 2.05, gold, 0.46);
    }
    block(cx, cz, 2.02, 0.1, 0.1, gold, 2.48);
    block(cx - 0.45, cz, 0.72, 0.55, 0.82, {
      color: 0xffffff,
      model: "mansion/suitcase",
      yaw: 0.2,
    }, 0.46);
    block(cx + 0.45, cz, 0.65, 0.52, 0.68, {
      color: 0xc49254,
      model: "mansion/suitcase",
      yaw: -0.35,
    }, 0.46);
  }
  for (const z of [-17.8, -13.2, -7.8, -1.6]) {
    block(15.25, z, 1.05, 1.6, 1.15, {
      color: 0xffffff,
      model: "mansion/drawer_cabinet",
      yaw: -Math.PI / 2,
    });
  }
  block(10.6, -17.8, 0.9, 0.9, 0.76, {
    color: 0xffffff,
    model: "mansion/cardboard_box",
  });
  block(10.6, -17.8, 0.76, 0.76, 0.62, {
    color: 0xffffff,
    model: "mansion/cardboard_box",
  }, 0.76);
  block(10.4, -1.4, 0.72, 0.72, 1.35, {
    color: 0x2048a8,
    model: "mansion/vase",
  });
}
