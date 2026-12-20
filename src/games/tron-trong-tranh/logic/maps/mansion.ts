import { builder, type Paint, type WallPaint } from "./builder";

// Hide-and-Seek Mansion: a marble grand hall with a staircase and balcony,
// damask corridors with checkered floors, a library, a blue parlour, a dining
// room and a laundry room. The seeker starts in the hall facing the stairs.
export const mansionSize = { left: -16, right: 16, front: -14, back: 32, height: 4.6 };
export const galleryEnd = 24;
/** The wall between the old house and the gallery wing behind it. */
export const mansionWing = 12;
export const balconyY = 2.3;

const marble: Paint = { color: 0xe8e0d0, finish: "marble" };
const checker: Paint = { color: 0xffffff, finish: "checker" };
const damask: Paint = { color: 0x4d7a33, finish: "damask" };
const blueDamask: Paint = { color: 0x4f86a6, finish: "damask" };
const panel: Paint = { color: 0x6a3a22, finish: "wood" };
const darkWood: Paint = { color: 0x4a2716, finish: "wood" };
const plaster: Paint = { color: 0xf3ebdc, finish: "plaster" };
const brick: Paint = { color: 0xa65a3f, finish: "brick" };
const cloth: Paint = { color: 0xf7f3ea, finish: "grain" };
const leather: Paint = { color: 0x6d2a1d, finish: "grain" };
const velvet: Paint = { color: 0xb3262a, finish: "grain" };
const black: Paint = { color: 0x1d1b1c, finish: "grain" };
const books: Paint = { color: 0xffffff, finish: "paper" };
const metal: Paint = { color: 0xd8dde0, finish: "metal" };
const redDamask: Paint = { color: 0x8e2f2f, finish: "damask" };
const roseWall: Paint = { color: 0xe3c4c8, finish: "wallpaper" };
const rug: Paint = { color: 0xffffff, finish: "rug" };
const art: Paint = { color: 0xffffff, finish: "art" };
const stripes: Paint = { color: 0xffffff, finish: "stripes" };
const gold: Paint = { color: 0xc9a24a, finish: "metal" };
const hallWall: WallPaint = { upper: damask, lower: panel };
const wingWall: WallPaint = { upper: damask, lower: darkWood };

export function mansion() {
  const { blocks, box, block, shell, wallX, wallZ, stairs, lineup, table } = builder();
  const { left, right, front, height: h } = mansionSize;
  const back = galleryEnd;
  shell(left, right, front, mansionSize.back, h, { floor: checker, wall: damask, ceiling: plaster });

  // Hall walls: doors into both wings and into the back corridor.
  for (const x of [-7, 7]) {
    wallZ(x, front, mansionWing, h, hallWall, [
      { at: -10, width: 1.5, top: 2.6 },
      { at: -2.5, width: 1.5, top: 2.6 },
      { at: 6, width: 1.5, top: 2.6 },
    ]);
  }
  // Foyer screen behind the hider line-up; the stair hall opens on the east.
  lineup(h, hallWall);
  wallX(1.6, -7, 7, h, hallWall, [
    { at: -4.5, width: 1.7, top: 2.7 },
    { at: 4.5, width: 1.7, top: 2.7 },
  ]);

  // Grand staircase to the balcony running along the back of the hall.
  stairs(0, -9.6, 3.2, 10, balconyY / 10, 0.3, -1, darkWood);
  block(0, -13.3, 14, 1.4, 0.2, darkWood, balconyY - 0.2);
  for (const [x0, x1] of [[-7, -1.6], [1.6, 7]]) {
    block((x0 + x1) / 2, -12.62, x1 - x0, 0.08, 0.95, darkWood, balconyY);
  }
  for (const x of [-1.68, 1.68]) block(x, -11.1, 0.12, 3.0, 1.0, darkWood, 0);
  // Marble pillars.
  for (const x of [-6.2, 6.2])
    for (const z of [-6.8, -11.2]) block(x, z, 0.6, 0.6, h, { ...marble, shape: "column" });
  // Grand piano with its bench: plain colliders, the decor draws the piano.
  const piano = { ...black, finish: "boundary" } as const;
  block(-4.4, -8.08, 1.5, 1.06, 0.96, piano);
  block(-4.73, -9.08, 0.84, 0.94, 0.96, piano);
  block(-4.4, -7.02, 0.9, 0.38, 0.6, piano);
  for (let i = 0; i < 6; i++) {
    const depth = [1.68, 1.73, 1.48, 1.04, 0.85, 0.67][i];
    block(-5.04 + i * 0.22, -7.85 - depth / 2, 0.22, depth, 0.12 + i * 0.12, piano, 0.96);
  }
  // Round tables with white cloths and chairs.
  for (const [x, z] of [[3.4, -8.2], [4.9, -10.9], [-2.4, -11.6]]) {
    block(x, z, 1.1, 1.1, 0.78, cloth);
    for (const [dx, dz] of [[0.85, 0], [-0.85, 0], [0, 0.85]])
      block(x + dx, z + dz, 0.42, 0.42, 0.95, darkWood);
  }
  // Side tables with vases near the walls of the hall.
  for (const z of [-8.6, -0.2]) {
    block(-6.55, z, 0.5, 1.0, 0.8, darkWood);
    block(6.55, z, 0.5, 1.0, 0.8, darkWood);
  }

  // Potted palms in the foyer corners.
  for (const x of [-6.3, 6.3]) {
    block(x, 1.1, 0.5, 0.5, 0.5, brick);
    block(x, 1.1, 0.8, 0.8, 1.2, { color: 0x3f7a35, finish: "grain" }, 0.5);
  }

  // West wing: library (front), corridor, blue parlour (back).
  wallX(-5, left, -7, h, wingWall, [{ at: -11.5, width: 1.5, top: 2.6 }]);
  wallX(0, left, -7, h, wingWall, [{ at: -11.5, width: 1.5, top: 2.6 }]);
  for (const z of [-13, -10.6, -8.2]) block(-15.72, z, 0.5, 2.2, 2.7, books);
  for (const x of [-13.4, -10.6]) block(x, -9.8, 0.5, 3.2, 2.2, books);
  table(-12, -6.6, 1.8, 0.9, 0.78, darkWood);
  block(-9, -13.6, 2.0, 0.6, 1.2, brick); // fireplace
  block(-14.6, -6.2, 0.9, 0.9, 0.9, leather);
  // Blue parlour.
  box(-11.5, h / 2, mansionWing - 0.02, 9, h, 0.04, blueDamask);
  box(left + 0.02, h / 2, 6, 0.04, h, 12, blueDamask);
  block(-14.9, 6, 1.0, 2.4, 0.8, velvet); // sofa
  block(-15.3, 6, 0.4, 2.4, 1.2, velvet);
  for (const [x, z] of [[-11.2, 9.8], [-9.2, 9.8]]) block(x, z, 0.9, 0.9, 0.95, velvet);
  block(-10.2, 7.4, 1.2, 0.8, 0.5, darkWood);
  block(-8.0, 3.2, 0.35, 0.35, 1.9, darkWood); // coat stand
  block(-12.5, 11.5, 2.4, 0.5, 2.2, darkWood); // wardrobe

  // East wing: dining room (front), corridor, laundry (back).
  wallX(-5, 7, right, h, wingWall, [{ at: 11.5, width: 1.5, top: 2.6 }]);
  wallX(0, 7, right, h, brick, [{ at: 11.5, width: 1.5, top: 2.6 }]);
  table(11.5, -9.5, 1.5, 5.0, 0.78, darkWood);
  for (const z of [-11.4, -9.5, -7.6])
    for (const x of [10.4, 12.6]) block(x, z, 0.45, 0.45, 1.0, darkWood);
  block(15.6, -9.5, 0.6, 3.0, 1.0, darkWood); // sideboard
  block(8.2, -13.5, 1.6, 0.6, 2.2, darkWood); // china cabinet
  // Laundry: brick walls, washing machines, folding tables piled with clothes.
  box(11.5, h / 2, mansionWing - 0.02, 9, h, 0.04, brick);
  box(right - 0.02, h / 2, 6, 0.04, h, 12, brick);
  for (const x of [9, 10, 11]) block(x, 11.4, 0.9, 0.8, 1.0, metal);
  for (const [x, z] of [[10.4, 6], [13.6, 6], [13.6, 2.8]]) {
    block(x, z, 1.6, 1.0, 0.8, darkWood);
    block(x - 0.3, z, 0.8, 0.7, 0.35, cloth, 0.8);
    block(x + 0.35, z, 0.7, 0.6, 0.5, { color: 0x3f5fae }, 0.8);
  }
  block(15.4, 10.6, 0.8, 2.0, 1.6, darkWood); // linen shelf

  // Back corridor behind the hall: benches, vases and potted plants.
  for (const x of [-4.8, 4.8]) block(x, 11.5, 1.8, 0.6, 0.5, leather);
  for (const x of [-1.6, 1.6]) block(x, 11.6, 0.5, 0.5, 1.0, marble);
  block(0, 6.8, 1.0, 1.0, 0.9, darkWood); // central planter

  // Back wing: a picture gallery (west) and the master bedroom (east), reached
  // from the parlour, the back corridor and the laundry.
  const wing = mansionWing + 0.1;
  wallX(wing, left, right, h, wingWall, [
    { at: -8.5, width: 1.5, top: 2.6 },
    { at: 0, width: 2, top: 2.8 },
    { at: 13, width: 1.5, top: 2.6 },
  ]);
  wallZ(4, wing, back, h, wingWall, [{ at: 18, width: 1.6, top: 2.6 }]);
  gallery();
  bedroom();
  // Stage, wings and costume racks. Both rooms lead backstage.
  block(-7, 30, 12, 3.8, 0.48, darkWood);
  block(-7, 27.85, 3.6, 0.5, 0.24, darkWood);
  for (const x of [-12, -2]) {
    block(x, 28.5, 1.7, 0.28, 3.6, velvet, 0.48);
    block(x, 30, 0.18, 2.8, 3.4, velvet, 0.48);
  }
  block(-7, 28.5, 11.7, 0.32, 0.6, velvet, 3.5);
  block(-7, 30.5, 4.8, 0.16, 2.5, art, 0.48);
  for (const x of [2, 8, 14]) {
    block(x, 28, 0.9, 3.6, 0.16, darkWood);
    for (const dz of [-1.7, 1.7]) block(x, 28 + dz, 0.85, 0.12, 2.2, darkWood);
    block(x, 28, 0.9, 3.6, 0.12, darkWood, 2.2);
    for (const [i, paint] of [velvet, stripes, cloth, blueDamask].entries())
      block(x, 26.86 + i * 0.76, 0.58, 0.72, 1.66, paint, 0.54);
  }
  for (const x of [4, 10]) {
    table(x, 31.4, 3, 0.9, 0.85, darkWood);
    block(x, 31.88, 2.1, 0.1, 1.3, metal, 1);
    block(x, 30.4, 0.65, 0.65, 0.54, { ...velvet, shape: "sack" });
  }
  return blocks;

  /** A painting hung on a wall: gilt frame with the canvas proud of it. */
  function painting(x: number, y: number, z: number, w: number, hh: number, facing: "x" | "-x" | "z" | "-z") {
    const along = facing === "z" || facing === "-z";
    const s = facing === "x" || facing === "z" ? 1 : -1;
    const [fw, fd] = along ? [w + 0.16, 0.06] : [0.06, w + 0.16];
    box(x, y, z, fw, hh + 0.16, fd, gold);
    const [cw, cd] = along ? [w, 0.04] : [0.04, w];
    box(x + (along ? 0 : s * 0.04), y, z + (along ? s * 0.04 : 0), cw, hh, cd, art);
  }

  function gallery() {
    wallX(back, left, 4, h, redDamask, [{ at: -7.7, width: 1.4, top: 2.7 }, { at: 0, width: 1.45, top: 2.7 }], 0.08);
    box(left + 0.02, h / 2, 18.1, 0.04, h, 11.8, redDamask);
    block(-6, 18, 14, 7, 0.02, rug);
    // Paintings along the outer walls, hung at eye level.
    for (const [x, w] of [[-13.6, 2.2], [-9.4, 1.6], [-5.6, 2.6], [-1.6, 1.6], [1.8, 1.4]])
      painting(x, 2.1, back - 0.06, w, w * 0.72, "-z");
    for (const [z, w] of [[15, 1.8], [19, 2.4], [22.4, 1.2]]) painting(left + 0.06, 2.1, z, w, w * 0.75, "x");
    // Free-standing display walls hung on both faces: the best cover in the wing.
    for (const x of [-10.5, -2.5]) {
      block(x, 18, 0.3, 5, 3, redDamask);
      for (const z of [16.6, 19.4]) {
        painting(x - 0.18, 1.8, z, 1.5, 1.1, "-x");
        painting(x + 0.18, 1.8, z, 1.5, 1.1, "x");
      }
    }
    // Busts and vases on marble plinths, a leather bench in each bay.
    for (const [x, z, bust] of [[-14.4, 13.4, 1], [-6.5, 15.2, 0], [-6.5, 21, 1], [1.8, 13.4, 0], [-14.4, 23, 0]] as const) {
      block(x, z, 0.8, 0.8, 1.0, marble);
      if (bust) block(x, z, 0.5, 0.4, 0.62, { ...marble, shape: "sack" }, 1.0);
      else block(x, z, 0.42, 0.42, 0.7, { color: 0x2f5d8a, finish: "mosaic", shape: "barrel" }, 1.0);
    }
    for (const [x, z] of [[-6.5, 18], [-14, 18.2], [1.2, 18.2]]) block(x, z, 0.6, 2, 0.48, leather);
    // A display case and a draped easel holding a half-painted canvas.
    table(-12.8, 21.6, 1.8, 0.9, 0.9, darkWood);
    block(-12.8, 21.6, 1.6, 0.7, 0.4, { color: 0xffffff, finish: "metal" }, 0.9);
    block(2.4, 22.6, 0.2, 1.6, 1.3, darkWood);
    block(2.25, 22.6, 0.06, 1.3, 1.0, art, 0.9);
    block(-4.4, 23.2, 1.4, 0.8, 1.4, { color: 0xffffff, finish: "crate" }); // packing crate
    block(-3.4, 23.3, 0.7, 0.7, 0.7, { color: 0xffffff, finish: "crate" });
  }

  function bedroom() {
    wallX(back, 4, right, h, roseWall, [{ at: 6.7, width: 1.6, top: 2.6 }, { at: 13.6, width: 1.6, top: 2.6 }]);
    box(right - 0.02, h / 2, 18.1, 0.04, h, 11.8, roseWall);
    block(10, 18, 6, 4.4, 0.02, rug);
    // Four-poster bed: posts, headboard, mattress and a patterned quilt.
    block(10, 23.55, 2.6, 0.24, 1.7, darkWood);
    block(10, 22.2, 2.4, 2.5, 0.6, cloth);
    block(10, 21.8, 2.44, 1.7, 0.1, rug, 0.6);
    for (const x of [9.4, 10.6]) block(x, 23.1, 0.7, 0.4, 0.22, { ...cloth, shape: "sack" }, 0.6);
    for (const [x, z] of [[8.78, 23.4], [11.22, 23.4], [8.78, 21.0], [11.22, 21.0]]) block(x, z, 0.14, 0.14, 2.6, darkWood);
    block(10, 22.2, 2.6, 2.54, 0.06, velvet, 2.6); // canopy
    // Bedside tables, a dresser with mirror, a wardrobe and a chest.
    for (const x of [8, 12]) block(x, 23.5, 0.6, 0.6, 0.6, darkWood);
    block(5, 21.5, 0.6, 2, 0.9, darkWood);
    block(4.4, 21.5, 0.06, 1.2, 1.1, metal, 1.0);
    block(15.6, 14, 0.8, 2.4, 2.3, darkWood);
    block(10, 20.4, 1.4, 0.6, 0.55, leather); // chest at the foot of the bed
    // Reading corner by the door: armchairs, a lamp table and a bookcase.
    for (const z of [13.6, 15.4]) block(5.2, z, 0.9, 0.9, 0.95, velvet);
    block(6.4, 14.5, 0.6, 0.6, 0.6, darkWood);
    block(8.4, 12.5, 2.2, 0.5, 2.2, books);
    // Folding screen with striped panels, a dressing corner behind it.
    block(13.2, 19.6, 0.08, 1.8, 1.8, stripes);
    block(14.2, 20.55, 1.9, 0.08, 1.8, stripes);
    block(15.2, 19.4, 0.7, 0.7, 0.8, { color: 0xd6c3a0, finish: "hay", shape: "barrel" }); // hamper
    block(15.4, 22.8, 0.6, 0.6, 0.5, brick);
    block(15.4, 22.8, 0.9, 0.9, 1.3, { color: 0x3f7a35, finish: "grain" }, 0.5);
  }
}
