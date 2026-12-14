import { site } from "./geometry";
const trees = [
  [-6, -7],
  [6, -8],
  [12, -4],
  [-13, -1],
  [5, 4],
  [-6, 6],
  [10, 10],
  [-13, 11],
  [14, 3],
  [-11, -10],
];
export function voxel() {
  const { box, blocks } = site(0x87be49, "pixel", 0);
  const brick = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
  ) => box(x, y, z, w, h, d, c, "pixel");
  function hill(x: number, z: number, w: number, d: number, h: number) {
    brick(x, (h - 0.26) / 2, z, w, h - 0.26, d, 0x98623e);
    brick(x, h - 0.13, z, w, 0.26, d, 0x74bc38);
  }
  for (const s of [-1, 1]) {
    hill(s * 14, 0, 4, 5, 1);
    hill(s * 14.9, 0, 2, 3, 2);
    hill(s * 12, -11, 8, 4, 2);
    hill(s * 12.9, -11.9, 6, 2, 3);
    hill(s * 9, 8, 4, 3, 1);
    hill(s * 4, 11.5, 5, 3, 2);
    hill(s * 4, 11.9, 3, 2, 3);
    hill(s * 6, -7.5, 3, 3, 1);
    hill(s * 10, -5, 2, 3, 1);
    hill(s * 9, 1, 2, 2, 1);
  }
  for (const [x, z] of trees) {
    const y = z <= -9 ? 2 : (Math.abs(x) === 6 && z < 0) || x === -13 ? 1 : 0;
    brick(x, y + 1.5, z, 1, 3, 1, 0x815434);
    brick(x, y + 3, z, 3, 2, 3, 0x398c39);
    brick(x, y + 4.5, z, 2, 1, 2, 0x5aaa39);
  }
  // Recessed ore tunnel and stepped ridgeline.
  brick(0, 3.5, -10.5, 8, 1, 4, 0x899295);
  brick(0, 4.25, -11, 6, 0.5, 3, 0x77bf42);
  for (const s of [-1, 1]) {
    brick(2.75 * s, 1.5, -10.5, 2.5, 3, 4, 0x818891);
    brick(3.5 * s, 1, -8, 1, 2, 1, 0x777f80);
    brick(s * 2, 1.5, -8, 1, 1, 1, 0x4c9098);
    brick(s * 2, 0.5, -8, 1, 1, 1, 0x69767d);
    brick(s * 1.5, 0.5, -7, 1, 1, 1, 0x888f94);
    hill(s * 3, 2, 2, 2, 1);
  }
  brick(0, 1.5, -12.75, 3, 3, 0.5, 0x44586b);
  // Timber hut with two open doors.
  for (const s of [-1, 1]) {
    brick(s * 2.5, 1.5, 7, 1, 3, 3, 0xd99b53);
    for (const z of [5, 9]) {
      brick(s * 1.5, 1.5, z, 1, 3, 1, 0xdfad66);
      brick(s * 2.5, 1.5, z, 1, 3, 1, 0x905231);
    }
  }
  brick(0, 3.5, 7, 7, 1, 6, 0x864333);
  brick(0, 4.5, 7, 5, 1, 4, 0xac553a);
  brick(0, 5.5, 7, 3, 1, 2, 0xc46841);
  return blocks;
}
