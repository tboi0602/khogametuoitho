import { builder, type Paint } from "./builder";

// Penguin hotel: an icy-blue lobby around the start with a reception desk and
// lounge sofas, a guest corridor of bedrooms behind it, a café on the west and
// a luggage room with an ice pool on the east.
export const hotelSize = { left: -17, right: 17, front: -14, back: 22, height: 4.2 };
/** Little penguin bellhops: x, z and facing. Solid so nobody walks through them. */
export const penguins: [number, number, number][] = [
  [-1.6, -9.3, 0],
  [3.4, -6.2, -0.6],
  [-14.4, -10, 0.8],
  [10.6, 4.4, Math.PI],
];

const ice: Paint = { color: 0xd9eef5, finish: "ice" };
const floor: Paint = { color: 0x9fc6d6, finish: "tile" };
const ceiling: Paint = { color: 0xeef6f8, finish: "plaster" };
const wall: Paint = { color: 0x8cc3dc, finish: "damask" };
const wood: Paint = { color: 0x8a5a36, finish: "wood" };
const counter: Paint = { color: 0xf2f2ea, finish: "marble" };
const sofa: Paint = { color: 0xd6473b, finish: "grain" };
const linen: Paint = { color: 0xf4f1ea, finish: "paper" };
const blanket: Paint = { color: 0x2f6fae, finish: "grain" };
const brass: Paint = { color: 0xc89a3a, finish: "metal" };
const penguin: Paint = { color: 0x1f2530, finish: "grain" };
const belly: Paint = { color: 0xf5f5f0, finish: "grain" };
const suitcase: Paint = { color: 0xe39a2d, finish: "crate" };

export function hotel() {
  const { blocks, block, shell, wallX, wallZ, lineup } = builder();
  const { left, right, front, back, height: h } = hotelSize;
  shell(left, right, front, back, h, { floor, wall, ceiling });
  const door = (at: number, width = 1.6) => ({ at, width, top: 2.5 });

  // Lobby (x -9..9, z -14..2) with the entrance wall of ice blocks at the front.
  wallZ(-9, front, 2, h, wall, [door(-10), door(-2)]);
  wallZ(9, front, 2, h, wall, [door(-10), door(-2)]);
  wallX(2, left, right, h, wall, [door(-13), door(-4.5, 2), door(4.5, 2), door(13)]);
  lineup(h, wall, -9); // screen between the entrance and the reception
  // Reception desk along the front, bell stand and key cabinet behind it.
  block(0, -10.2, 6.4, 0.9, 1.1, counter);
  block(-3.6, -9.1, 0.9, 3.1, 1.1, counter);
  block(0, -13.6, 4.4, 0.6, 2.4, wood);
  block(1.2, -10.2, 0.3, 0.3, 0.2, brass, 1.1);
  // Waiting benches by the entrance screen.
  for (const x of [-8.1, 8.1]) {
    block(x, -3.9, 0.7, 1.6, 0.45, sofa);
    block(x + Math.sign(x) * 0.28, -3.9, 0.14, 1.6, 0.9, sofa);
  }
  // Ice pillars and lounge corners.
  for (const [x, z] of [[-7.4, -12.2], [7.4, -12.2], [-7.4, 0.4], [7.4, 0.4]])
    block(x, z, 0.9, 0.9, h, ice);
  for (const [x, z, turn] of [[-6.6, -6.8, 1], [6.6, -6.8, -1]] as const) {
    block(x, z, 1.0, 2.6, 0.45, sofa); // seat
    block(x - turn * 0.4, z, 0.25, 2.6, 0.95, sofa); // back
    block(x + turn * 1.3, z, 0.8, 0.8, 0.45, wood); // coffee table
  }
  // Penguin statue on a plinth beside the front desk.
  block(5.2, -11.6, 1.0, 1.0, 0.5, ice);
  block(5.2, -11.6, 0.7, 0.6, 1.1, penguin, 0.5);
  block(5.2, -11.92, 0.46, 0.06, 0.8, belly, 0.6);
  block(-5.4, -11.8, 0.8, 0.5, 0.7, suitcase); // forgotten luggage
  for (const [x, z] of penguins) block(x, z, 0.44, 0.44, 0.82, { color: 0x1f2530, finish: "boundary" });

  // West café (x -17..-9, z -14..2): tables, a bar and stools.
  block(-16.4, -6, 1.0, 7, 1.05, wood);
  for (const z of [-8.4, -6, -3.6]) block(-15.4, z, 0.45, 0.45, 0.7, { ...brass, shape: "column" });
  for (const [x, z] of [[-12.2, -11.4], [-12.2, -1.2], [-11.6, -6.4]]) {
    block(x, z, 1.0, 1.0, 0.75, counter);
    block(x - 0.9, z, 0.45, 0.45, 0.45, sofa);
    block(x + 0.9, z, 0.45, 0.45, 0.45, sofa);
  }
  block(-16.2, -13.2, 1.2, 1.2, 1.8, ice); // drinks fridge

  // East luggage room (x 9..17, z -14..2): trolleys and an ice pool rim.
  for (const [x, z] of [[11, -12.6], [14.8, -12.6], [16.2, -7.6], [11.4, 0.6], [16.2, 0.2]]) {
    block(x, z, 1.1, 0.7, 0.7, suitcase);
    block(x, z, 0.9, 0.6, 0.55, blanket, 0.7);
  }
  block(13, -6, 3.6, 0.3, 0.4, ice); // pool rim
  block(13, -3.4, 3.6, 0.3, 0.4, ice);
  block(11.35, -4.7, 0.3, 2.3, 0.4, ice);
  block(14.65, -4.7, 0.3, 2.3, 0.4, ice);
  block(10.4, -9.4, 0.6, 2.2, 2.0, brass); // luggage rack

  // Guest corridor (z 2..5) and four bedrooms behind it (z 5..13).
  wallX(5, left, right, h, wall, [door(-13), door(-4.5), door(4.5), door(13)]);
  for (const x of [-8.5, 0, 8.5]) wallZ(x, 5, 13, h, wall);
  wallX(13, left, right, h, wall, [-10, -1.5, 1.5, 10].map(x => door(x)));
  // A winter lounge with ice alcoves and a sunken-looking blue dance floor.
  block(0, 17.5, 8, 6, 0.025, ice);
  for (const side of [-1, 1]) {
    wallZ(side * 6, 15, 20, 2.2, ice, [door(17.5, 2)]);
    for (const z of [15, 20]) {
      block(side * 6, z, 0.7, 0.7, h, { ...ice, shape: "column" });
      block(side * 13, z, 3.2, 1, 0.44, sofa);
      block(side * 13, z + (z < 17 ? -0.42 : 0.42), 3.2, 0.18, 0.85, sofa, 0.44);
      for (const dx of [-1.45, 1.45]) block(side * 13 + dx, z, 0.3, 1, 0.32, { ...blanket, shape: "sack" }, 0.44);
    }
    block(side * 13, 17.5, 1.6, 1.6, 0.64, { ...counter, shape: "column" });
    block(side * 8, 18.8, 1, 2.8, 1.1, counter);
    for (const z of [18, 19.5]) block(side * 9, z, 0.5, 0.5, 0.7, { ...brass, shape: "column" });
    block(side * 3.4, 20.5, 1, 1, 1.8, ice);
  }
  for (const cx of [-12.75, -4.25, 4.25, 12.75]) {
    // Bed against the back wall, nightstands, wardrobe and armchair.
    block(cx, 11.2, 2.4, 3.2, 0.55, wood);
    block(cx, 11.4, 2.3, 2.8, 0.2, linen, 0.55);
    block(cx, 10.6, 2.3, 1.5, 0.12, blanket, 0.75);
    block(cx, 12.75, 2.4, 0.3, 1.2, wood); // headboard
    block(cx - 1.65, 12.4, 0.6, 0.6, 0.6, wood);
    block(cx + 1.65, 12.4, 0.6, 0.6, 0.6, wood);
    block(cx + 3.4, 7.4, 0.8, 1.8, 2.1, wood); // wardrobe
    block(cx - 3.2, 6.6, 0.8, 0.8, 0.45, sofa);
    block(cx - 3.55, 6.6, 0.15, 0.8, 0.95, sofa);
    // Plush penguin on the bed.
    block(cx - 0.6, 11.9, 0.4, 0.35, 0.5, penguin, 0.75);
  }
  return blocks;
}
