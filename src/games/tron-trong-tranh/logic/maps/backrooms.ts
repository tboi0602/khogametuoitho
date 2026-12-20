import { builder, type Paint } from "./builder";

// Backrooms: endless-feeling yellow office maze with damp carpet, fluorescent
// ceiling panels, square pillars and abandoned furniture. Walls follow a fixed
// seed so every client builds the identical maze.
export const backroomsSize = { left: -18, right: 18, front: -15, back: 13, height: 3.6 };
export const cell = 4;

const carpet: Paint = { color: 0xc9b98a, finish: "carpet" };
const paper: Paint = { color: 0xd8c76e, finish: "wallpaper" };
const ceiling: Paint = { color: 0xe6dfbf, finish: "tile" };
const pillar: Paint = { color: 0xf1ead0, finish: "plaster" };
const wood: Paint = { color: 0xb88a55, finish: "wood" };
const grey: Paint = { color: 0x8c8f8a, finish: "metal" };
const cushion: Paint = { color: 0x8a6d4b, finish: "grain" };
const vending: Paint = { color: 0xb8352c, finish: "metal" };

// Cells kept open around the start: the seeker at (0, -1.48) and the hider row.
function reserved(x: number, z: number) {
  return x > -9 && x < 8 && z > -7 && z < 1.5;
}

export function backrooms() {
  const { blocks, block, shell, wallX, wallZ, lineup } = builder();
  const { left, right, front, back, height: h } = backroomsSize;
  shell(left, right, front, back, h, { floor: carpet, wall: paper, ceiling });
  let seed = 7331;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // Interior walls on the cell grid; each edge is solid, doored or missing.
  for (let x = left + cell; x < right; x += cell)
    for (let z = front; z < back; z += cell) {
      const z1 = Math.min(back, z + cell);
      if (reserved(x, z + cell / 2) || reserved(x, z1 - 0.5)) continue;
      const r = rand();
      if (r < 0.38) wallZ(x, z, z1, h, paper);
      else if (r < 0.72) wallZ(x, z, z1, h, paper, [{ at: (z + z1) / 2, width: 1.4, top: 2.3 }]);
    }
  for (let z = front + cell; z < back; z += cell)
    for (let x = left; x < right; x += cell) {
      const x1 = Math.min(right, x + cell);
      if (reserved(x + cell / 2, z) || reserved(x1 - 0.5, z)) continue;
      const r = rand();
      if (r < 0.34) wallX(z, x, x1, h, paper);
      else if (r < 0.7) wallX(z, x, x1, h, paper, [{ at: (x + x1) / 2 + (rand() - 0.5), width: 1.4, top: 2.3 }]);
    }
  lineup(h, paper, -9);
  // Square pillars in the open start area and at some grid corners.
  for (const [x, z] of [[-6, -1], [6, -1], [-6, -6.6], [4, -6.6], [-2.4, 1], [2.6, 1]])
    block(x, z, 0.6, 0.6, h, pillar);
  // Furniture clusters: chair piles, drawers, coat stands, desks, vending machines.
  const chairs = (x: number, z: number) => {
    block(x, z, 0.5, 0.5, 0.48, wood);
    block(x, z - 0.22, 0.5, 0.06, 0.95, wood);
    block(x + 0.05, z + 0.05, 0.5, 0.5, 0.45, cushion, 0.48);
  };
  for (const [x, z] of [[-15.8, -12.5], [-12, 10.5], [14.5, -12.6], [11, 7], [-15.6, 2.4]]) {
    chairs(x, z);
    chairs(x + 0.7, z);
  }
  for (const [x, z] of [[-13.4, -6.3], [11.2, 0.6], [-3.6, 10.6], [15.6, 10.6]]) {
    block(x, z, 1.0, 0.5, 1.2, wood); // chest of drawers
  }
  for (const [x, z] of [[-7.6, -12.8], [7.4, 11.4], [16.2, -4.4]]) block(x, z, 1.6, 0.8, 0.75, wood); // desks
  for (const [x, z] of [[-1.2, -13.9], [0.2, -13.9], [17.3, 6.2]]) block(x, z, 1.0, 0.8, 1.9, vending);
  for (const [x, z] of [[-9.6, -2.6], [13.2, -8.6]]) block(x, z, 0.3, 0.3, 1.8, grey); // coat stands
  block(-16.9, 7.4, 1.4, 2.2, 0.9, grey); // filing cabinet
  return blocks;
}
