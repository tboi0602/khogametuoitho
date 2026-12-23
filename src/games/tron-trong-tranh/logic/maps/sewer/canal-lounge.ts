import type { Builder, Paint } from "../builder";
import { greenPipes } from "./tunnels";

export const canal = { z: 7.8, width: 4.4 };
export const canalEnd = 13.0;
export const bridges = [-11, 0, 12] as const;

/** Irregular concrete stepping stones sitting in the muddy brown canal (orig-sewer.jpg top-left!). */
export const canalStones: ReadonlyArray<[number, number, number, number]> = [
  [-6.8, 7.2, 1.15, 0.95],
  [-4.4, 8.6, 1.25, 1.05],
  [-2.6, 6.8, 0.95, 0.85],
  [3.4, 7.4, 1.2, 1.0],
  [5.8, 8.8, 1.1, 0.95],
  [8.4, 7.0, 1.05, 0.9],
  [-14.6, 8.2, 1.15, 1.0],
  [15.2, 7.6, 1.1, 0.95],
];

/** Neon-purple floor lamps along the rear edge of the elevated steel-grate platform: [x, z, y]. */
export const neonLamps: ReadonlyArray<[number, number, number]> = [
  [-3.8, 18.45, 3.6],
  [3.8, 18.45, 3.6],
  [-11.8, 18.45, 3.6],
  [11.8, 18.45, 3.6],
];

const brick: Paint = { color: 0xffffff, finish: "sewer_brick" };
const concrete: Paint = { color: 0x6f756e, finish: "concrete_raw" };
const stoneMud: Paint = { color: 0x5c5b55, finish: "concrete_raw" };
const steel: Paint = { color: 0x3b4448, finish: "metal" };
const grateDark: Paint = { color: 0x4b5359, finish: "metal" };
const hazard: Paint = { color: 0xd99b26, finish: "metal" };
const greenPipePaint: Paint = { color: 0x268238, finish: "metal", shape: "column" };
const blueDrum: Paint = { color: 0x204d9c, finish: "metal", shape: "barrel" };
const gap = (at: number) => ({ at, width: 3.4, top: 3.4 });

/**
 * South half of Sewer:
 * - Wet muddy-brown canal (z = 5.6..10.0) with concrete stepping stones & 3 rusted steel bridges
 * - South Vaulted Chamber (z = 13..21) with giant green drain pipes, racks, barrels & pallets
 * - Twin steel staircases at x = ±16.6 rising to the iconic Elevated Neon-Purple Steel-Grate
 *   Lounge ("Cầu bảo trì", y = 3.6 m) furnished with red dining chairs & round black tables!
 */
export function buildCanalAndLounge(b: Builder, height: number) {
  const { block, wallX, stairs, blocks } = b;

  // --- 1. South Canal Wall (z = 13.0) with 3 Arched Bridge Portals ---
  wallX(
    canalEnd,
    -18,
    18,
    height,
    { upper: brick, lower: concrete, dado: 1.05 },
    [...bridges].map(gap),
  );

  // Brick vault pilasters along north & south canal edges (supporting semicircular brick arches!)
  for (const x of [-14, -8, -2, 4, 10, 16]) {
    for (const z of [3.0, 12.6]) {
      block(x, z, 0.78, 0.78, height - 1.8, brick);
      block(x, z, 0.94, 0.94, 0.24, concrete, height - 1.9);
    }
  }

  // --- 2. Concrete Stepping Stones in Muddy Canal & 3 Rusted Steel Bridges ---
  for (const [sx, sz, sw, sd] of canalStones) {
    const stone = block(sx, sz, sw, sd, 0.16, stoneMud);
    stone.step = true;
  }
  for (const bx of bridges) {
    // Low rusted steel deck crossing the muddy canal
    const deck = block(bx, canal.z, 2.85, 5.2, 0.15, grateDark);
    deck.step = true;
    for (const s of [-1, 1]) {
      block(bx + s * 1.36, canal.z, 0.1, 5.2, 0.11, hazard, 0.98);
      for (let i = -2; i <= 2; i++) {
        block(bx + s * 1.36, canal.z + i, 0.09, 0.09, 0.92, steel, 0.14);
      }
    }
  }

  // --- 3. South Vault Chamber Lower Floor (z = 13..21) ---
  for (const [x, z, r] of greenPipes.slice(3)) {
    block(x, z, r * 2, r * 2, height, greenPipePaint);
  }
  // Industrial racks, drums, barrels, ladders & cardboard boxes tucked under the catwalk
  block(-10.5, 19.6, 2.4, 1.1, 2.3, {
    color: 0xffffff,
    model: "mansion/metal_rack",
  });
  block(10.5, 19.6, 2.4, 1.1, 2.3, {
    color: 0xffffff,
    model: "mansion/metal_rack",
  });
  for (const [x, z] of [
    [-2.4, 19.8],
    [-1.2, 19.8],
    [1.6, 19.8],
    [13.4, 16.0],
  ]) {
    block(x, z, 0.85, 0.85, 1.15, blueDrum);
  }
  block(2.8, 19.6, 0.9, 0.9, 1.1, { color: 0xffffff, model: "mansion/barrel" });
  block(-4.2, 15.6, 0.92, 0.92, 0.78, { color: 0xffffff, model: "mansion/cardboard_box" });
  block(8.4, 15.6, 0.92, 0.92, 0.78, { color: 0xffffff, model: "mansion/cardboard_box" });
  block(0, 20.4, 0.65, 0.42, 3.2, { color: 0xffffff, model: "mansion/ladder" });
  block(-14.6, 13.6, 0.42, 0.42, 0.86, { color: 0xffffff, model: "mansion/fire_extinguisher" });

  // --- 4. Twin Stairs (x = ±16.6) & Elevated Neon-Purple Steel-Grate Lounge ("Cầu bảo trì", y = 3.6) ---
  // Continuous central steel-grate lounge deck spanning x = -15.5..15.5, z = 16.2..18.8 at exact y = 3.6!
  block(0, 17.5, 31.0, 2.5, 0.18, grateDark, 3.42);
  // Front safety railing along north edge of catwalk (z = 16.3)
  block(0, 16.3, 29.0, 0.08, 0.1, hazard, 4.42);
  for (let x = -14; x <= 14; x += 2) {
    block(x, 16.3, 0.08, 0.08, 0.86, steel, 3.6);
  }
  // Exact twin staircases preserved for stairs.test.ts: x = ±16.6, z = 14.8..19.3 -> y = 3.6!
  for (const s of [-1, 1]) {
    stairs(16.6 * s, 14.8, 1.72, 18, 0.2, 0.25, 1, steel);
    // Highlight every 3rd step with hazard yellow strip (matching industrial stairs)
    for (let i = 0; i < 18; i += 3) {
      blocks[blocks.length - 18 + i].color = 0xd99b26;
    }
    // Landing decks connecting stair top (z = 19.3..20.3) seamlessly to central grate lounge & outer wall
    block(15.15 * s, 18.87, 1.25, 1.55, 0.18, grateDark, 3.42);
    block(16.725 * s, 19.79, 2.55, 0.98, 0.18, grateDark, 3.42);
  }
  // Curved rusty canal pipes collision hulls (visual tubes in architecture.ts, climbable!)
  const pipeHull: Paint = { color: 0, finish: "boundary" };
  const colHull: Paint = { color: 0, finish: "boundary", shape: "column" };
  block(-5.6, 9.15, 1.12, 1.45, 2.0, pipeHull);
  block(-5.6, 9.85, 1.12, 1.15, 2.2, colHull, 2.0);
  block(-5.6, 11.4, 1.12, 2.8, 1.4, pipeHull, 4.1);
  block(6.4, 6.65, 1.12, 1.45, 2.0, pipeHull);
  block(6.4, 5.65, 1.12, 1.18, 2.2, colHull, 2.0);
  block(6.4, 4.0, 1.12, 2.6, 1.5, pipeHull, 4.1);
  // Neon floor lamp 2-tier column collision hulls (base/pole + wide purple shade)
  for (const [lx, lz, ly] of neonLamps) {
    block(lx, lz, 0.4, 0.4, 1.38, colHull, ly);
    block(lx, lz, 0.74, 0.74, 0.5, colHull, ly + 1.38);
  }

  // ICONIC NEON-PURPLE LOUNGE FURNITURE ON THE STEEL GRATE (orig-sewer.jpg bottom-left!)
  // Two bistro clusters: round black-draped tables + bright crimson red wooden chairs!
  for (const cx of [-7.5, 0, 7.5]) {
    block(cx, 17.55, 1.05, 1.05, 0.78, {
      color: 0x26202e,
      model: "mansion/round_table",
    }, 3.6);
    block(cx - 1.05, 17.55, 0.66, 0.66, 0.96, {
      color: 0xd42228,
      model: "mansion/dining_chair",
      yaw: Math.PI / 2,
    }, 3.6);
    block(cx + 1.05, 17.55, 0.66, 0.66, 0.96, {
      color: 0xd42228,
      model: "mansion/dining_chair",
      yaw: -Math.PI / 2,
    }, 3.6);
  }
}
