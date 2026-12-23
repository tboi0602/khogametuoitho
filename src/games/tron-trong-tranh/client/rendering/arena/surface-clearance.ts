import type { Solid } from "../../../logic/maps/geometry";

const axes = [
  ["x", "w"],
  ["y", "h"],
  ["z", "d"],
] as const;

// Resolve coplanar faces once, before static batching. Avoid depth bias on
// whole meshes (which would also move unrelated walls in the same batch).
export function surfaceClearance(blocks: Solid[]) {
  const out = blocks.slice();
  for (const [axis, size] of axes)
    for (const sign of [-1, 1]) {
      const planes = new Map<number, number[]>();
      for (const [i, b] of blocks.entries()) {
        if (
          b.model ||
          b.finish === "boundary" ||
          b.shape === "sack" ||
          b.shape === "pipe" ||
          (axis !== "y" && b.shape)
        )
          continue;
        const k = Math.round((b[axis] + (sign * b[size]) / 2) * 1e5);
        const group = planes.get(k);
        if (group) group.push(i);
        else planes.set(k, [i]);
      }
      const area = (b: Solid) => (b.w * b.h * b.d) / b[size];
      for (const group of planes.values()) {
        if (group.length < 2) continue;
        group.sort((i, j) => area(blocks[j]) - area(blocks[i]));
        const offsets = new Map<number, number>();
        for (let m = 1; m < group.length; m++) {
          const i = group[m],
            b = blocks[i];
          let offset = 0;
          for (let n = 0; n < m; n++) {
            const j = group[n],
              a = blocks[j];
            if (a.finish === b.finish && a.color === b.color) continue;
            if (
              axes.some(
                ([p, d]) => Math.abs(a[p] - b[p]) * 2 >= a[d] + b[d] - 1e-5,
              )
            )
              continue;
            offset = Math.max(offset, (offsets.get(j) ?? 0) + 0.006);
          }
          if (!offset) continue;
          offsets.set(i, offset);
          const current = out[i];
          // Recess column caps into the slab. Frame edges project outwards.
          const delta =
            axis === "y" && b.h > 1 && area(b) < 2 ? -offset : offset;
          out[i] = {
            ...current,
            [axis]: current[axis] + (sign * delta) / 2,
            [size]: current[size] + delta,
          };
        }
      }
    }
  return out;
}
