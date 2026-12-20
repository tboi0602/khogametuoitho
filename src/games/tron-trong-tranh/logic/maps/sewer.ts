import { builder, type Paint, type WallPaint } from "./builder";

// Sewer: a concrete junction chamber (the start) joined by arched openings to
// a pipe tunnel in front, a pump room and a barrel store at the sides and a
// long canal tunnel at the back. Big pipes double as ledges to climb on.
export const sewerSize = { left: -18, right: 18, front: -15, back: 22, height: 4.4 };
export const canalEnd = 13;
export const canal = { z: 7.4, width: 2.4 };

const concrete: Paint = { color: 0x8d8f86, finish: "concrete" };
const floor: Paint = { color: 0x6f716a, finish: "concrete" };
const ceiling: Paint = { color: 0x55574f, finish: "concrete" };
const brick: Paint = { color: 0x7d4a37, finish: "brick" };
const pipe: Paint = { color: 0x5f7f6e, finish: "metal", shape: "pipe" };
const rustPipe: Paint = { color: 0x9a5a32, finish: "metal", shape: "pipe" };
const riser: Paint = { color: 0x5f7f6e, finish: "metal", shape: "column" };
const rust: Paint = { color: 0x9a5a32, finish: "metal" };
const barrel: Paint = { color: 0x2f6f9a, finish: "metal", shape: "barrel" };
const rustDrum: Paint = { color: 0x9a5a32, finish: "metal", shape: "barrel" };
const sandbag: Paint = { color: 0x9a9384, finish: "hay", shape: "sack" };
const pallet: Paint = { color: 0xb08a5a, finish: "wood" };
// Brick above a soot-stained concrete footing, like an old storm drain.
const tunnel: WallPaint = { upper: brick, lower: concrete, dado: 1.0 };
const hazard: Paint = { color: 0xd7a52a, finish: "metal" };
const crate: Paint = { color: 0x9c7446, finish: "crate" };

export function sewer() {
  const { blocks, block, shell, wallX, wallZ } = builder();
  const { left, right, front, back, height: h } = sewerSize;
  shell(left, right, front, back, h, { floor, wall: brick, ceiling });
  const arch = (at: number, width = 2.4) => ({ at, width, top: 3.0 });
  // Chamber walls with arched openings.
  wallX(-5.1, left, right, h, tunnel, [arch(-13, 2), arch(-7.4, 1.3), arch(7, 1.6), arch(13, 2)]);
  wallX(2, left, right, h, tunnel, [arch(-13), arch(0, 3), arch(13)]);
  wallZ(-8, -5, 2, h, tunnel, [arch(-1.5)]);
  wallZ(8, -5, 2, h, tunnel, [arch(-1.5)]);

  // Front pipe tunnel: two long pipes along the far wall, valves and barrels.
  block(0, -14.55, 36, 0.7, 0.7, pipe, 0.3);
  block(0, -14.55, 36, 0.5, 0.5, rustPipe, 1.6);
  for (const x of [-15, -7, 1, 9, 16]) block(x, -14.1, 0.4, 0.4, 2.6, riser); // risers
  for (const [x, z] of [[-10.4, -6.2], [-9.6, -6.2], [-10, -7], [4.5, -6.4], [15.6, -12.6]])
    block(x, z, 0.62, 0.62, 0.9, barrel);
  block(2.4, -12.2, 1.2, 1.2, 1.2, crate);
  block(2.4, -12.2, 1.2, 1.2, 1.2, crate, 1.2);
  block(3.6, -12.2, 1.2, 1.2, 1.2, crate);
  block(-3.5, -13.4, 2.2, 1.4, 1.5, hazard); // generator
  // Sandbag walls and stacked pallets to crouch behind.
  sandbags(-12.4, -9.6, 5, 3);
  sandbags(11.2, -9.2, 4, 2);
  for (let i = 0; i < 4; i++) block(7, -12.6, 1.2, 1.0, 0.14, pallet, i * 0.15);
  for (let i = 0; i < 2; i++) block(-6.2, -9.4, 1.2, 1.0, 0.14, pallet, i * 0.15);

  // Junction chamber (start): a drain grate island and a few pipes overhead.
  block(-7.55, 0.4, 0.7, 2.6, 0.7, pipe, 0.25); // pipe along the west wall
  block(7.55, 0.4, 0.7, 2.6, 0.7, pipe, 0.25);

  // West pump room.
  for (const [x, z] of [[-15.6, -3.6], [-15.6, -0.4]]) {
    block(x, z, 2.0, 1.6, 1.4, rust); // pump housing
    block(x, z, 0.6, 0.6, 1.0, riser, 1.4);
  }
  block(-11.2, 1.1, 2.6, 0.9, 1.0, hazard); // control desk
  block(-17.55, -1.5, 0.7, 6.0, 0.7, pipe, 1.9); // wall pipe ledge
  // East barrel store.
  const barrels: [number, number, number][] = [
    [10.4, -4.2, 1], [11.1, -4.2, 2], [11.8, -4.2, 1], [15.8, -4.4, 2], [16.5, -4.4, 1],
    [15.8, -0.4, 1], [16.5, -0.4, 2], [12.6, 0.8, 1],
  ];
  for (const [x, z, n] of barrels)
    for (let i = 0; i < n; i++) block(x, z, 0.62, 0.62, 0.9, i % 2 ? rustDrum : barrel, i * 0.9);
  block(13.6, -2.2, 1.4, 1.4, 1.3, crate);

  // Canal tunnel at the back: walkways either side of shallow water, brick
  // arches every few metres, a footbridge and service alcoves.
  for (const x of [-14, -8, -2, 4, 10, 16]) {
    block(x, canalEnd - 0.35, 0.7, 0.7, h, concrete);
    block(x, 2.45, 0.7, 0.7, h, concrete); // pilasters on the chamber wall
  }
  block(0, canalEnd - 0.4, 36, 0.6, 0.6, pipe, 2.7);
  wallX(canalEnd, left, right, h, tunnel, [arch(-10), arch(0), arch(7), arch(13)]);
  // Filtration tanks with maintenance steps, staggered to break sightlines.
  for (const [x, z] of [[-15, 17], [-6, 19], [3, 16], [11, 18]]) {
    block(x, z, 3, 3, 2.5, { ...pipe, shape: "barrel" });
    block(x, z, 0.6, 0.6, h - 2.5, riser, 2.5);
    block(x + 2, z, 1, 1.5, 1.2, crate);
    block(x + 3, z, 0.9, 1, 0.65, rustDrum);
    block(x - 1.9, z - 1, 0.6, 0.6, 1.8, hazard);
  }
  block(0, back - 0.5, 36, 0.8, 0.8, rustPipe, 0.4);
  sandbags(-10, 16, 4, 4);
  sandbags(0, 20, 6, 4);
  for (const [x, z] of [[-12, 11.6], [-11.3, 11.6], [7.2, 3.4], [14.2, 11.8]])
    block(x, z, 0.62, 0.62, 0.9, barrel);
  block(-5.2, 11.9, 1.6, 0.9, 1.0, crate);
  block(12, 3.5, 1.4, 1.2, 1.4, hazard); // junction box
  sandbags(-15.2, 4.2, 3, 2);
  sandbags(1.6, 11.9, 4, 2);
  return blocks;

  /** A short wall of sandbags, `n` across and `rows` high, along x. */
  function sandbags(x: number, z: number, n: number, rows: number) {
    for (let r = 0; r < rows; r++)
      for (let i = 0; i < n - (r % 2); i++)
        block(x + (i - (n - 1) / 2 + (r % 2) * 0.5) * 0.62, z, 0.6, 0.38, 0.24, sandbag, r * 0.24);
  }
}
