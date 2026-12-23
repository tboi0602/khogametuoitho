import type { Builder, Paint } from "../builder";

/** 2D wooden cutout dairy cows: [x, z, yawRad] with easel struts behind them. */
export const cowCutouts: ReadonlyArray<[number, number, number]> = [
  [-12.6, 1.8, 0.35],
  [-10.2, 3.2, 0.12],
  [-13.0, 5.4, 0.55],
  [-9.6, 7.6, -0.22],
  [-12.4, 8.8, 0.28],
];

/** 2D wooden cutout fluffy sheep: [x, z, yawRad] with easel struts behind them. */
export const sheepCutouts: ReadonlyArray<[number, number, number]> = [
  [-7.2, 1.4, -0.18],
  [-7.6, 4.4, 0.24],
  [-6.8, 7.4, -0.35],
  [-8.6, 9.2, 0.15],
];

/** Giant orange pumpkins in raised garden beds: [x, z, radius, baseY]. */
export const pumpkins: ReadonlyArray<[number, number, number, number]> = [
  [-3.8, 6.6, 0.38, 0.32],
  [-3.8, 8.2, 0.44, 0.32],
  [-3.8, 9.6, 0.34, 0.32],
  [-1.2, 7.0, 0.42, 0.32],
  [-1.2, 8.8, 0.36, 0.32],
  [1.4, 6.8, 0.38, 0.32],
  [1.4, 8.5, 0.45, 0.32],
  [1.4, 9.8, 0.32, 0.32],
];

/** Compact vintage farm tractor parked in the southeast studio corner. */
export const tractor = { x: 10.6, z: 6.8 };

const fenceWhite: Paint = { color: 0xf6f5f0, finish: "grain" };
const plank: Paint = { color: 0xb68452, finish: "wood" };
const darkWood: Paint = { color: 0x6f4a28, finish: "wood" };
const soil: Paint = { color: 0x4a2f19, finish: "grain" };
const crate: Paint = { color: 0xc89250, finish: "crate" };
const hay: Paint = { color: 0xffffff, finish: "hay_bale" };
const roundBale: Paint = { color: 0xffffff, finish: "hay_bale", shape: "barrel" };
const awning: Paint = { color: 0xffffff, finish: "stripes" };
const tractorGreen: Paint = { color: 0x4ca63b, finish: "metal" };
const steel: Paint = { color: 0x5b666b, finish: "metal" };
const cabbage: Paint = { color: 0x5ca346, finish: "grass_turf", shape: "sack" };
const cutoutBlock: Paint = { color: 0, finish: "boundary" };

/**
 * South, West & East halves of Indoor Country:
 * - 2D Wooden Cutout Dairy Cows & Fluffy Sheep pasture (signature hiding spots!)
 * - White wooden studio ranch fences dividing the mowed studio turf
 * - Central wooden crate stage & Bronze Horse Statue
 * - Raised pumpkin & vegetable garden beds + Red-and-White Striped Market Tent
 * - Southeast equipment yard with vintage crawlable Tractor, metal racks & Studio EXIT door
 */
export function buildPastureAndGarden(b: Builder) {
  const { block, table } = b;

  const rails = (x0: number, z0: number, x1: number, z1: number) => {
    const w = Math.abs(x1 - x0) || 0.08;
    const d = Math.abs(z1 - z0) || 0.08;
    for (const y of [0.42, 0.84]) {
      block((x0 + x1) / 2, (z0 + z1) / 2, w, d, 0.1, fenceWhite, y);
    }
    const n = Math.max(1, Math.round(Math.max(w, d) / 1.45));
    for (let i = 0; i <= n; i++) {
      block(
        x0 + ((x1 - x0) * i) / n,
        z0 + ((z1 - z0) * i) / n,
        0.13,
        0.13,
        1.08,
        fenceWhite,
      );
    }
  };

  // --- 1. Iconic White Wooden Studio Ranch Fences (matching orig-farm.jpg) ---
  // Central divider fence with generous walk-through gaps
  rails(-5.4, 0.2, -1.8, 0.2);
  rails(1.8, 0.2, 5.6, 0.2);
  // West cow/sheep pasture enclosure (open gaps on east & north)
  rails(-14.2, -0.4, -8.2, -0.4);
  rails(-5.4, 0.2, -5.4, 3.2);
  rails(-5.4, 5.6, -5.4, 9.6);
  // Right barn-front ranch fence corner
  rails(11.6, -4.6, 14.5, -4.6);
  rails(11.6, -4.6, 11.6, -1.6);

  // --- 2. 2D Wooden Cutout Dairy Cows & Sheep (yaw-aligned stepped strips + rear easel support) ---
  const addCutoutHull = (x: number, z: number, yaw: number, span: number, height: number) => {
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const segLen = span / 3;
    const thick = 0.24;
    const sw = Math.abs(cos) * segLen + Math.abs(sin) * thick;
    const sd = Math.abs(sin) * segLen + Math.abs(cos) * thick;
    for (const s of [-1, 0, 1]) {
      block(x + cos * s * segLen, z - sin * s * segLen, sw, sd, height, cutoutBlock);
    }
    // Rear yellow A-frame easel footprint
    block(x - sin * 0.28, z - cos * 0.28, span * 0.45 * Math.abs(cos) + 0.24, span * 0.45 * Math.abs(sin) + 0.24, height * 0.58, cutoutBlock);
  };
  for (const [x, z, yaw] of cowCutouts) {
    addCutoutHull(x, z, yaw, 1.9, 1.42);
  }
  for (const [x, z, yaw] of sheepCutouts) {
    addCutoutHull(x, z, yaw, 1.14, 0.92);
  }
  // Wooden feed trough & milk barrels inside pasture
  block(-13.8, 3.4, 0.9, 2.2, 0.56, darkWood);
  block(-13.8, 3.4, 0.72, 1.95, 0.18, hay, 0.56);
  block(-13.9, 7.2, 0.85, 0.85, 1.05, {
    color: 0xffffff,
    model: "mansion/barrel",
  });
  block(-13.9, 8.3, 0.85, 0.85, 1.05, {
    color: 0xffffff,
    model: "mansion/barrel",
  });

  // --- 3. Central Studio Lawn Feature: Stepped Wooden Crate Platform & Bronze Horse Statue ---
  // Iconic wooden stage right in front of the balloon & barn lane (matching orig-farm.jpg!)
  block(7.2, -3.2, 3.2, 2.2, 0.44, plank);
  block(7.2, -4.0, 2.4, 1.1, 0.44, plank, 0.44);
  block(8.2, -3.9, 0.88, 0.88, 0.74, crate, 0.88);
  block(6.2, -3.1, 0.82, 0.82, 0.68, {
    color: 0xffffff,
    model: "mansion/cardboard_box",
  }, 0.44);

  // Bronze Horse Statue on low timber plinth in central-east lawn
  block(5.4, 2.6, 1.35, 2.15, 0.34, darkWood);
  block(5.4, 2.6, 1.05, 1.85, 1.75, {
    color: 0xffffff,
    model: "mansion/horse_statue",
    variant: "bronze",
    yaw: -Math.PI / 4,
  }, 0.34);

  // --- 4. South Raised Pumpkin & Cabbage Garden Beds + Striped Market Tent ---
  for (const x of [-3.8, -1.2, 1.4]) {
    block(x, 8.2, 1.45, 4.4, 0.32, soil);
    // Low timber bed edging
    for (const sx of [-0.72, 0.72]) {
      block(x + sx, 8.2, 0.08, 4.44, 0.36, darkWood);
    }
  }
  for (const [x, z, r, y] of pumpkins) {
    block(x, z, r * 2, r * 2, r * 1.45, cutoutBlock, y);
  }
  for (const [x, z] of [
    [-3.8, 7.4],
    [-1.2, 7.9],
    [-1.2, 9.6],
    [1.4, 7.6],
  ]) {
    block(x, z, 0.56, 0.56, 0.38, cabbage, 0.32);
  }

  // Red-and-white striped Market Tent / Produce Stand (crawlable counter!)
  table(4.8, 8.6, 3.0, 1.05, 0.92, plank);
  for (const dx of [-1.42, 1.42]) {
    for (const dz of [-0.46, 0.46]) {
      block(4.8 + dx, 8.6 + dz, 0.11, 0.11, 2.45, fenceWhite);
    }
  }
  block(4.8, 8.6, 3.4, 1.65, 0.1, awning, 2.45);
  block(3.9, 8.6, 0.68, 0.56, 0.34, crate, 0.92);
  block(4.8, 8.6, 0.68, 0.56, 0.34, crate, 0.92);
  block(5.7, 8.6, 0.68, 0.56, 0.34, crate, 0.92);

  // --- 5. Southeast Equipment Yard: Compact Crawlable Tractor, Racks & Studio Props ---
  const { x: tx, z: tz } = tractor;
  // Chassis with 0.82 m crawl space underneath!
  block(tx, tz, 4.2, 1.62, 0.42, tractorGreen, 0.82);
  // Engine hood
  block(tx - 0.95, tz, 2.15, 1.56, 0.86, tractorGreen, 1.24);
  // Open cab posts & roof canopy
  for (const s of [-1, 1]) {
    for (const dx of [0.22, 1.85]) {
      block(tx + dx, tz + s * 0.7, 0.11, 0.11, 1.95, tractorGreen, 1.24);
    }
    // Wheels (boundary collision; sculpted tires & yellow rims rendered in cutouts.ts)
    for (const [dx, r] of [
      [-1.38, 0.62],
      [1.32, 0.96],
    ]) {
      block(tx + dx, tz + s * 0.96, 2 * r, 0.46, 2 * r, cutoutBlock);
    }
  }
  block(tx + 1.05, tz, 2.1, 1.92, 0.16, tractorGreen, 3.16);
  block(tx + 1.28, tz, 0.62, 0.92, 0.55, darkWood, 1.24);
  block(tx - 1.35, tz, 0.16, 0.16, 1.08, { ...steel, shape: "column" }, 2.1);

  // Equipment yard racks, crates, bales & studio fire extinguisher near east wall
  block(13.8, 1.2, 1.15, 2.35, 2.25, {
    color: 0xffffff,
    model: "mansion/metal_rack",
    yaw: -Math.PI / 2,
  });
  block(13.8, -1.5, 1.35, 1.35, 1.15, roundBale);
  block(12.2, 1.5, 0.95, 0.95, 0.82, crate);
  block(12.2, 1.5, 0.78, 0.78, 0.65, {
    color: 0xffffff,
    model: "mansion/cardboard_box",
  }, 0.82);
  block(14.3, 9.6, 0.42, 0.42, 0.88, {
    color: 0xffffff,
    model: "mansion/fire_extinguisher",
  });
  block(8.4, 9.6, 0.88, 0.88, 1.08, {
    color: 0xffffff,
    model: "mansion/barrel",
  });
  block(7.3, 9.8, 0.95, 0.95, 0.78, crate);
  // Industrial Studio EXIT fire doors & overhead EXIT boxes (visual frames in fixtures.ts)
  const doorHull: Paint = { color: 0, finish: "boundary" };
  block(14.88, -2.5, 0.24, 1.48, 2.72, doorHull);
  block(14.82, -2.5, 0.24, 0.74, 0.34, doorHull, 2.89);
  block(-14.88, -11.5, 0.24, 1.48, 2.72, doorHull);
  block(-14.82, -11.5, 0.24, 0.74, 0.34, doorHull, 2.89);
}
