import { contactShapes } from "./contact-shapes";
import { rayIndex } from "./ray-index";
import type { Box, Point, Solid } from "./geometry";
import type { MapId } from "./catalog";
import { mansion } from "./mansion";
import { farm } from "./farm";
import { backrooms } from "./backrooms";
import { sewer } from "./sewer";
import { hotel } from "./hotel";
export type { Box, Point } from "./geometry";
const layouts: Record<MapId, () => Solid[]> = {
  mansion,
  farm,
  backrooms,
  sewer,
  hotel,
};
const cache = new Map<MapId, ReturnType<typeof index>>();
export function world(id: MapId = "mansion") {
  let w = cache.get(id);
  if (!w) {
    w = index(layouts[id]());
    cache.set(id, w);
  }
  return w;
}
export function overlap(a: Box, b: Box) {
  return (
    Math.abs(a.x - b.x) * 2 < a.w + b.w - 1e-9 &&
    Math.abs(a.z - b.z) * 2 < a.d + b.d - 1e-9 &&
    Math.abs(a.y - b.y) * 2 < a.h + b.h - 1e-9
  );
}
// A whole model fits inside a cell plus the one-unit margin.
function index(visuals: Solid[]) {
  const blocks = visuals.flatMap(contactShapes);
  const grid = new Map<number, Solid[]>();
  const cell = (x: number) => Math.floor(x / 3);
  const key = (x: number, z: number) => x + 64 * z;
  for (const b of blocks) {
    if (b.y <= 0) continue;
    for (let x = cell(b.x - b.w / 2 - 1); x <= cell(b.x + b.w / 2 + 1); x++) {
      for (let z = cell(b.z - b.d / 2 - 1); z <= cell(b.z + b.d / 2 + 1); z++) {
        const id = key(x, z);
        const list = grid.get(id) ?? [];
        list.push(b);
        grid.set(id, list);
      }
    }
  }
  return {
    blocks,
    visuals,
    cast: rayIndex(blocks, ray),
    nearby(x: number, z: number) {
      return grid.get(key(cell(x), cell(z))) ?? blocks;
    },
  };
}
const axes = [
  ["x", "w"],
  ["y", "h"],
  ["z", "d"],
] as const;
export function ray(o: Point, v: Point, b: Box, padding = 0) {
  let near = 0,
    far = Infinity;
  for (const [axis, size] of axes) {
    const delta = b[axis] - o[axis],
      half = b[size] / 2 + padding;
    if (Math.abs(v[axis]) < 1e-8) {
      if (Math.abs(delta) > half) return Infinity;
      continue;
    }
    const a = (delta - half) / v[axis],
      c = (delta + half) / v[axis];
    near = Math.max(near, Math.min(a, c));
    far = Math.min(far, Math.max(a, c));
    if (near > far) return Infinity;
  }
  return near;
}
export function wall(o: Point, v: Point, padding = 0, mapId?: MapId) {
  return world(mapId).cast(o, v, padding, Infinity);
}
