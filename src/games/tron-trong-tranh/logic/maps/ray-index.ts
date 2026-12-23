import type { Box, Point } from "./geometry";
type Intersect = (
  origin: Point,
  direction: Point,
  box: Box,
  padding: number,
) => number;

// Static hierarchy over all floors. Bounds must include thin walls and floors,
// even when they are excluded from the movement grid.
export function rayIndex(blocks: Box[], intersect: Intersect) {
  const axes = [
    ["x", "w"],
    ["y", "h"],
    ["z", "d"],
  ] as const;
  function build(
    list: Box[],
  ): (o: Point, v: Point, padding: number, nearest: number) => number {
    const bounds: Box = { x: 0, y: 0, z: 0, w: 0, h: 0, d: 0, color: 0 };
    let split: keyof Point = "x",
      span = 0;
    for (const [axis, size] of axes) {
      let min = Infinity,
        max = -Infinity;
      for (const b of list) {
        min = Math.min(min, b[axis] - b[size] / 2);
        max = Math.max(max, b[axis] + b[size] / 2);
      }
      bounds[axis] = (max + min) / 2;
      bounds[size] = max - min + 1e-7;
      if (max - min > span) {
        span = max - min;
        split = axis;
      }
    }
    if (list.length <= 8)
      return (o, v, padding, nearest) => {
        if (intersect(o, v, bounds, padding) >= nearest) return nearest;
        for (const b of list)
          nearest = Math.min(nearest, intersect(o, v, b, padding));
        return nearest;
      };
    list.sort((a, b) => a[split] - b[split]);
    const mid = list.length >> 1;
    const left = build(list.slice(0, mid)),
      right = build(list.slice(mid));
    return (o, v, padding, nearest) => {
      if (intersect(o, v, bounds, padding) >= nearest) return nearest;
      return v[split] > 0
        ? right(o, v, padding, left(o, v, padding, nearest))
        : left(o, v, padding, right(o, v, padding, nearest));
    };
  }
  return build([...blocks]);
}
