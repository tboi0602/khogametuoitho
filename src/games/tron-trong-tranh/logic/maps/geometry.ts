export type Point = { x: number; y: number; z: number };
export type Box = Point & { w: number; h: number; d: number; color: number };
export type Finish =
  | "grain"
  | "pixel"
  | "wood"
  | "tile"
  | "paper"
  | "roof"
  | "crate"
  | "boundary";
export type Solid = Box & { finish?: Finish };

// New arenas use sRGB colours directly. The school keeps its indexed palette.
export function site(floor: number, finish: Finish, wall: number, height = 8) {
  const blocks: Solid[] = [];
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    finish: Finish = "grain",
  ) {
    blocks.push({ x, y, z, w, h, d, color, finish });
  }
  box(0, -0.1, 0, 32, 0.2, 26, floor, finish);
  const surface = wall ? "grain" : "boundary";
  for (const sign of [-1, 1]) {
    box(sign * 16.1, height / 2, 0, 0.2, height, 26, wall, surface);
    box(0, height / 2, sign * 13.1, 32, height, 0.2, wall, surface);
  }
  box(0, height + 0.1, 0, 32, 0.2, 26, wall, surface);
  return { box, blocks };
}
export type AddBox = ReturnType<typeof site>["box"];
