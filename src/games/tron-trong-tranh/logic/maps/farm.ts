import { builder, type Paint } from "./builder";

// Indoor Country: a huge indoor hall dressed as a farm. Grass floor, teal
// sky-painted walls, a red barn with a hay loft, hay bale stacks, fences, a cow
// pen, a silo and feed sheds. The seeker starts in the open pasture.
export const farmSize = { left: -18, right: 18, front: -15, back: 34, height: 8 };
export const barn = { x: 11, z: -10, w: 10, d: 8, loft: 2.6 };

const grass: Paint = { color: 0x7fb24a, finish: "grass" };
const sky: Paint = { color: 0x5cc9c0, finish: "plaster" };
const ceiling: Paint = { color: 0xbfe9f2, finish: "plaster" };
const red: Paint = { color: 0xa9342c, finish: "wood" };
const white: Paint = { color: 0xf2efe6, finish: "wood" };
const hay: Paint = { color: 0xd9b25a, finish: "hay" };
const fence: Paint = { color: 0xf4f1ea, finish: "wood" };
const plank: Paint = { color: 0x9b6a3f, finish: "wood" };
const steel: Paint = { color: 0xb9c3c7, finish: "metal" };
const crate: Paint = { color: 0xc58b4b, finish: "crate" };
const soil: Paint = { color: 0x6b4a2e, finish: "concrete" };
const glass: Paint = { color: 0xcfe9e4, finish: "ice" };
const awning: Paint = { color: 0xffffff, finish: "stripes" };
const pot: Paint = { color: 0xb5643c, finish: "brick" };
const cabbage: Paint = { color: 0x7fbf5a, finish: "grass", shape: "sack" };
const pumpkin: Paint = { color: 0xe8862e, finish: "grain", shape: "sack" };
const roundBale: Paint = { color: 0xd9b25a, finish: "hay", shape: "barrel" };

export function farm() {
  const { blocks, block, shell, wallX, wallZ, lineup } = builder();
  const { left, right, front, back, height } = farmSize;
  shell(left, right, front, back, height, { floor: grass, wall: sky, ceiling });

  // Red barn with an open front door, a hay loft and a ladder-height ledge.
  const bx0 = barn.x - barn.w / 2,
    bx1 = barn.x + barn.w / 2,
    bz0 = barn.z - barn.d / 2,
    bz1 = barn.z + barn.d / 2,
    bh = 4.6;
  wallX(bz1, bx0, bx1, bh, red, [{ at: barn.x, width: 3.2, top: 3.4 }]);
  wallX(bz0, bx0, bx1, bh, red);
  wallZ(bx0, bz0, bz1, bh, red, [{ at: barn.z, width: 1.4, top: 2.4 }]);
  wallZ(bx1, bz0, bz1, bh, red);
  block(barn.x, barn.z, barn.w + 0.6, barn.d + 0.6, 0.25, red, bh); // roof slab
  block(barn.x, barn.z, barn.w + 0.2, barn.d * 0.55, 0.35, red, bh + 0.25); // ridge step
  block(barn.x, barn.z, barn.w - 0.2, barn.d * 0.2, 0.3, red, bh + 0.6);
  // White trim around the big door.
  for (const s of [-1, 1]) block(barn.x + s * 1.7, bz1 + 0.13, 0.22, 0.06, 3.4, white);
  block(barn.x, bz1 + 0.13, 3.6, 0.06, 0.22, white, 3.4);
  // Loft over the back half of the barn, reachable by stacked bales.
  block(barn.x, bz0 + 1.8, barn.w - 0.4, 3.4, 0.2, plank, barn.loft - 0.2);
  for (const [x, z, n] of [[bx0 + 1.2, bz0 + 4.2, 1], [bx0 + 2.4, bz0 + 4.2, 2], [bx0 + 2.4, bz0 + 3.0, 3]] as const)
    block(x, z, 1.1, 1.0, n * 0.8, hay);
  for (const x of [bx1 - 1.2, bx1 - 2.4]) block(x, bz0 + 0.9, 1.1, 1.4, 0.8, hay, barn.loft);

  // Painted billboard the hiders line up in front of.
  lineup(3, { upper: red, lower: white, dado: 0.9 });
  for (const x of [-6.6, 5.2]) block(x, -5.35, 0.25, 0.25, 3, plank);
  // Silo next to the barn.
  block(17, -4.4, 2.0, 2.0, 6.0, steel);
  // Feed shed on the west side with a lean-to roof.
  wallZ(-17.9, -13, -7, 3, plank);
  wallX(-13, -18, -12, 3, plank, [{ at: -14.5, width: 1.3, top: 2.3 }]);
  wallX(-7, -18, -12, 3, plank, [{ at: -15.2, width: 1.3, top: 2.3 }]);
  wallZ(-12, -13, -7, 3, plank, [{ at: -10, width: 1.6, top: 2.4 }]);
  block(-15, -10, 6.4, 6.4, 0.2, red, 3);
  for (const [x, z] of [[-16.6, -11.6], [-16.6, -8.4], [-13.6, -11.8]]) block(x, z, 1.0, 1.0, 1.0, crate);
  block(-16.6, -10, 1.0, 1.0, 1.0, crate, 1.0);

  // Hay bale stacks in the pasture: steps for climbing and gaps for hiding.
  const bales: [number, number, number][] = [
    [-9, -10.5, 2], [-7.9, -10.5, 1], [-9, -9.4, 1],
    [-4.5, -12.6, 3], [-3.4, -12.6, 2], [-2.3, -12.6, 1], [-4.5, -11.5, 1],
    [4, -12.8, 1], [5.1, -12.8, 2],
    [-11.5, 3.5, 2], [-10.4, 3.5, 1], [-11.5, 4.6, 1],
    [3.5, 9.5, 2], [4.6, 9.5, 2], [5.7, 9.5, 1], [4.6, 10.6, 3],
  ];
  for (const [x, z, n] of bales)
    for (let i = 0; i < n; i++) block(x, z, 1.1, 1.05, 0.8, hay, i * 0.8);

  // Cow pen: white fence with posts and two rails, open gate toward the pasture.
  const pen = { x0: -15, x1: -7, z0: 1, z1: 10 };
  const rails = (x0: number, z0: number, x1: number, z1: number) => {
    const w = Math.abs(x1 - x0) || 0.08,
      d = Math.abs(z1 - z0) || 0.08;
    for (const y of [0.45, 0.85]) block((x0 + x1) / 2, (z0 + z1) / 2, w, d, 0.1, fence, y);
    const n = Math.max(1, Math.round(Math.max(w, d) / 1.5));
    for (let i = 0; i <= n; i++)
      block(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, 0.12, 0.12, 1.05, fence);
  };
  rails(pen.x0, pen.z1, pen.x1, pen.z1);
  rails(pen.x0, pen.z0, pen.x0, pen.z1);
  rails(pen.x1, pen.z0 + 2.2, pen.x1, pen.z1);
  rails(pen.x0, pen.z0, pen.x1 - 2.2, pen.z0);
  block(-13.4, 8.6, 1.8, 0.6, 0.5, steel); // trough
  block(-10, 9.2, 0.5, 0.5, 0.9, plank); // milk stand
  // Cows (simple solid bodies; the renderer adds heads and patches).
  for (const [x, z] of [[-12.2, 5.8], [-9.4, 3.4]]) {
    block(x, z, 0.75, 1.7, 0.85, white, 0.55);
    block(x, z - 1.05, 0.5, 0.55, 0.5, white, 1.0); // head
    for (const dx of [-0.25, 0.25]) for (const dz of [-0.6, 0.6]) block(x + dx, z + dz, 0.16, 0.16, 0.55, white);
  }
  // Long fence across the back pasture.
  rails(-2, 6, 9, 6);
  rails(9, 6, 9, 12.6);
  // Vegetable bed and a tractor shed by the back wall.
  block(12.5, 9.5, 5, 3, 0.25, soil);
  block(-1.5, 11.6, 3, 2, 1.6, { color: 0x3c8f4a, finish: "metal" }); // tractor body
  block(0.4, 11.6, 0.9, 2.2, 1.3, { color: 0x222222, finish: "grain" }); // rear wheels
  block(-4, 12.2, 1.2, 1.2, 1.2, crate);
  block(15.5, 1.5, 1.2, 1.2, 1.2, crate);
  block(15.5, 1.5, 1.2, 1.2, 1.2, crate, 1.2);
  block(16.6, 2.8, 1.2, 1.2, 1.2, crate);
  // Water tank on legs.
  block(-16.4, -2.5, 2.2, 2.2, 1.6, { ...steel, shape: "barrel" }, 1.4);
  for (const dx of [-0.9, 0.9]) for (const dz of [-0.9, 0.9]) block(-16.4 + dx, -2.5 + dz, 0.14, 0.14, 1.4, plank);

  // Back field: a chicken coop, the vegetable garden with a scarecrow, a
  // market stall and a greenhouse full of potted plants.
  coop(-14, 21);
  garden();
  greenhouse(12.5, 19.5);
  // Market stall: counter, posts and a striped awning over produce crates.
  block(4.5, 14.6, 3.2, 0.8, 1.0, plank);
  for (const x of [3.05, 5.95]) block(x, 15.2, 0.12, 0.12, 2.4, plank);
  block(4.5, 14.9, 3.6, 1.6, 0.08, awning, 2.4);
  for (const [x, p] of [[3.6, pumpkin], [4.5, cabbage], [5.4, pumpkin]] as const) {
    block(x, 14.6, 0.8, 0.6, 0.3, crate, 1.0);
    block(x, 14.6, 0.55, 0.45, 0.28, p, 1.3);
  }
  for (const [x, z] of [[2.2, 13.8], [2.2, 15.0], [6.9, 14.2]]) block(x, z, 1.0, 1.0, 0.9, crate);
  // Round bales stacked against the west wall, a well and a wheelbarrow.
  for (const [x, z, y] of [[-16.6, 14.8, 0], [-16.6, 16.3, 0], [-16.6, 15.55, 1.2], [-15.1, 14.8, 0]] as const)
    block(x, z, 1.4, 1.4, 1.2, roundBale, y);
  block(-9.5, 15.5, 1.5, 1.5, 0.8, { color: 0x9a8f80, finish: "brick", shape: "barrel" });
  for (const x of [-10.1, -8.9]) block(x, 15.5, 0.12, 0.12, 2.0, plank, 0.8);
  block(-9.5, 15.5, 1.7, 1.0, 0.12, red, 2.8);
  block(8, 23.6, 0.7, 1.3, 0.45, steel, 0.3);
  block(8, 23.0, 0.5, 0.2, 0.3, plank);
  for (const x of [-4, 4]) block(x, 24.6, 2.6, 0.6, 1.2, crate);
  block(-4, 24.6, 1.2, 0.6, 1.2, crate, 1.2);
  // Orchard lanes and an open-sided packing shed.
  for (const x of [-15, -10, -5, 0]) for (const z of [27.6, 32]) {
    block(x, z, 0.55, 0.55, 2.3, { ...plank, shape: "column" });
    for (const dx of [-0.6, 0.6])
      block(x + dx, z, 2.1, 2.6, 1.8, { ...cabbage, color: dx < 0 ? 0x47833d : 0x69a53a }, 2);
    for (const dx of [-0.85, 0, 0.85])
      block(x + dx, z - 1.19, 0.32, 0.32, 0.32, { ...pumpkin, color: 0xca3922 }, 2.55);
  }
  for (const x of [-13, -7, -2]) {
    block(x, 30, 1.3, 1, 0.8, crate);
    block(x + 1.25, 30, 1, 1, 1.3, roundBale);
  }
  for (const x of [5, 10, 15]) {
    for (const z of [27, 33]) block(x, z, 0.24, 0.24, 3.2, plank);
    block(x, 32, 2.6, 1.4, 1.3, hay);
    block(x + 0.6, 32, 1.3, 1.4, 1.3, hay, 1.3);
    block(x, 29, 1.1, 1.1, 1.2, crate);
  }
  block(10, 30, 11.6, 7, 0.24, red, 3.2);
  rails(5, 33, 15, 33);
  return blocks;

  function coop(x: number, z: number) {
    const w = 4.2,
      d = 3.2,
      wh = 2.2;
    wallX(z - d / 2, x - w / 2, x + w / 2, wh, red, [{ at: x + 0.8, width: 1.0, top: 1.7 }]);
    wallX(z + d / 2, x - w / 2, x + w / 2, wh, red);
    wallZ(x - w / 2, z - d / 2, z + d / 2, wh, red);
    wallZ(x + w / 2, z - d / 2, z + d / 2, wh, red, [{ at: z, width: 0.9, bottom: 1.0, top: 1.7 }]);
    block(x, z, w + 0.5, d + 0.5, 0.2, white, wh);
    block(x, z, w - 0.6, d * 0.4, 0.3, white, wh + 0.2);
    // Nesting boxes along the back wall and a perch.
    for (const dx of [-1.3, -0.3]) block(x + dx, z + d / 2 - 0.45, 0.9, 0.7, 0.7, hay);
    block(x - 0.8, z - 0.2, 2.2, 0.08, 0.08, plank, 1.0);
    // Ramp up to the door.
    block(x + 0.8, z - d / 2 - 0.6, 1.0, 1.0, 0.12, plank);
  }

  function garden() {
    // Raised beds with cabbages and pumpkins in rows, paths between them.
    for (const [i, x] of [-6.4, -4, -1.6, 1.6].entries()) {
      block(x, 19.5, 1.4, 6.4, 0.3, soil);
      for (let k = 0; k < 5; k++) {
        const z = 17 + k * 1.25;
        block(x, z, i % 2 ? 0.8 : 0.55, i % 2 ? 0.75 : 0.5, i % 2 ? 0.5 : 0.36, i % 2 ? pumpkin : cabbage, 0.3);
      }
    }
    // Scarecrow: post, crossbar, straw head and a wide hat.
    block(0, 22.8, 0.14, 0.14, 1.9, plank);
    block(0, 22.8, 1.4, 0.1, 0.1, plank, 1.45);
    block(0, 22.8, 0.5, 0.36, 0.6, { color: 0x4f6fa6, finish: "grain" }, 0.95);
    block(0, 22.8, 0.36, 0.32, 0.36, { ...hay, shape: "sack" }, 1.9);
    block(0, 22.8, 0.7, 0.7, 0.06, { color: 0xb08a4a, finish: "hay" }, 2.22);
    // A low picket fence around the garden with a gate gap at the front.
    rails(-7.6, 15.6, -2.2, 15.6);
    rails(-0.6, 15.6, 2.8, 15.6);
    rails(-7.6, 15.6, -7.6, 23.6);
    rails(2.8, 15.6, 2.8, 23.6);
  }

  function greenhouse(x: number, z: number) {
    const w = 7,
      d = 7,
      wh = 2.7;
    // White frame with glass panes; the door faces the garden.
    wallZ(x - w / 2, z - d / 2, z + d / 2, wh, glass, [{ at: z, width: 1.4, top: 2.3 }], 0.08);
    wallZ(x + w / 2, z - d / 2, z + d / 2, wh, glass, [], 0.08);
    wallX(z - d / 2, x - w / 2, x + w / 2, wh, glass, [], 0.08);
    wallX(z + d / 2, x - w / 2, x + w / 2, wh, glass, [], 0.08);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) block(x + (sx * w) / 2, z + (sz * d) / 2, 0.16, 0.16, wh + 0.1, white);
    block(x, z, w + 0.2, d + 0.2, 0.1, glass, wh);
    block(x, z, 0.16, d + 0.2, 0.25, white, wh + 0.1);
    // Potting benches with pots, a tall rubber plant and sacks of soil.
    for (const bz of [z - 2.2, z + 2.2]) {
      block(x + 0.6, bz, 4.6, 1.0, 0.85, plank);
      for (let i = 0; i < 4; i++) {
        block(x - 1.1 + i * 1.15, bz, 0.4, 0.4, 0.35, pot, 0.85);
        block(x - 1.1 + i * 1.15, bz, 0.46, 0.46, 0.4, { ...cabbage, color: 0x4f9a48 }, 1.2);
      }
    }
    block(x + 2.7, z, 0.7, 0.7, 0.6, pot);
    block(x + 2.7, z, 1.0, 1.0, 1.4, { color: 0x3f7a35, finish: "grass" }, 0.6);
    for (const dz of [-0.6, 0.2]) block(x - 2.6, z + dz, 0.8, 0.6, 0.55, { color: 0xc9b48a, finish: "hay", shape: "sack" });
  }
}
