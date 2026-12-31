import { canteen, guardhouse, services } from "./plan";
import type { Build } from "./structures";

// Viewed through the entrance. Storage is on the left, seats to the right.
export const pantry = { x: -2.24, z: 1.19, door: -4.11, gap: 1.28 };
export const stockRack = { x: -3.62, z: 3.86, w: 2.34, d: 0.62, h: 2.08 };
// One continuous L, with a return short enough to enter from the pantry corner.
export const shop = [
  { x: -1.95, z: -2.64, w: 3.52, d: 0.78 },
  { x: -3.32, z: -1.16, w: 0.78, d: 2.18 },
];
export const lunch = { x: 2.54, z: 0.42, width: 4.19, height: 0.8, bench: 1.03, hammock: -2.57, stand: 4.18 };
export const roofPosts = [-canteen.depth / 2 + 0.1, 0, canteen.depth / 2 - 0.1];
export const lookout = { z: -0.08, w: 2.18, bottom: 1.02, h: 1.52 };

export function annexes(add: Build) {
  for (const site of services) {
    const a = site.width / 2,
      b = site.depth / 2,
      y = site.base;
    const guard = site === guardhouse;
    add(site, 0, 0, 0, site.width, y, site.depth, "floor");
    const wall = guard ? "plaster" : "thatch";
    add(site, 0, y, -b, site.width, 3.2, 0.17, wall);
    for (const side of [-1, 1]) {
      if (!guard && side === 1) {
        for (const z of roofPosts) add(site, a - 0.04, y, z, 0.19, 3.2, 0.19, "barrier");
        continue;
      }
      if (guard && side === -1) {
        const { z, w, bottom, h } = lookout;
        for (const s of [-1, 1]) {
          const span = b - w / 2 - s * z;
          add(site, -a, y, z + (s * (w + span)) / 2, 0.17, 3.2, span, "plaster");
        }
        add(site, -a, y, z, 0.17, bottom, w, "plaster");
        add(site, -a, y + bottom, z, 0.12, h, w, "barrier");
        add(site, -a, y + bottom + h, z, 0.17, 3.2 - bottom - h, w, "plaster");
      } else add(site, side * a, y, 0, 0.17, 3.2, site.depth, wall);
      if (!guard) continue;
      const gap = 0.87;
      const w = a - gap,
        x = side * (gap + w / 2);
      add(site, x, y, b, w, 1, 0.18, "cream");
      add(site, x, y + 1, b, w, 1.5, 0.14, "barrier");
    }
    if (guard) {
      add(site, 0, y + 2.5, b, site.width, 0.7, 0.18, "cream");
      add(site, 0, y + 3.14, 0, site.width + 0.58, 0.22, site.depth + 0.64, "barrier");
      add(site, 0, 0, b + 0.79, 3, y / 2, 0.4, "stone");
      add(site, 0, 0, b + 0.29, 3, y, 0.6, "stone");
    }
  }
  const { x, z, door, gap } = pantry;
  const { width, depth, base } = canteen;
  add(canteen, x, base, (z + depth / 2) / 2, 0.14, 3.2, depth / 2 - z, "thatch");
  for (const [start, end] of [
    [-width / 2, door - gap / 2],
    [door + gap / 2, x],
  ])
    add(canteen, (start + end) / 2, base, z, end - start, 3.2, 0.14, "thatch");
  add(canteen, door, base + 2.32, z, gap, 0.88, 0.14, "thatch");
  add(canteen, (x - width / 2) / 2, base, depth / 2, x + width / 2, 3.2, 0.15, "thatch");
  for (const part of shop) add(canteen, part.x, base, part.z, part.w, 1.08, part.d, "counter");
}
