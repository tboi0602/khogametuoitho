import type { BufferGeometry } from "three";
import { area, side, rows } from "../../logic/paint/skin";
const height = rows * 6;
export const key = (x: number, y: number, z: number) => x + y * 64 + z * 4096;
export const cell = (x: number) => Math.floor(x * 20);
// Invert the mesh UVs once. Neighbouring points on the mannequin stay
// neighbours for the brush even across seams in the texture.
export function indexSurface(g: BufferGeometry) {
  const pos = g.attributes.position,
    uv = g.attributes.uv;
  const points = new Float32Array(3 * area * 6);
  const used = new Uint8Array(area * 6);
  const distanceSq = new Float32Array(area * 6).fill(Infinity);
  const bins = new Map<number, number[]>();
  for (let i = 0; i < uv.count; i += 3) {
    const x0 = uv.getX(i) * side - 0.5,
      y0 = uv.getY(i) * height - 0.5;
    const x1 = uv.getX(i + 1) * side - 0.5,
      y1 = uv.getY(i + 1) * height - 0.5;
    const x2 = uv.getX(i + 2) * side - 0.5,
      y2 = uv.getY(i + 2) * height - 0.5;
    const den = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
    if (Math.abs(den) < 1e-7) continue;
    const right = Math.min(side - 1, Math.ceil(Math.max(x0, x1, x2)));
    const bottom = Math.min(height - 1, Math.ceil(Math.max(y0, y1, y2)));
    const start = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
    for (
      let y = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
      y <= bottom;
      y++
    )
      for (let x = start; x <= right; x++) {
        const u = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / den;
        const v = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / den;
        const w = 1 - u - v;

        const index = y * side + x;
        if (used[index]) continue;
        let a = u,
          b = v,
          c = w;
        if (Math.min(u, v, w) >= -0.0001) used[index] = 1;
        else {
          // A triangle can be thinner than one texel. Include every texel
          // touched by the linear filter, even when no centre falls inside.
          let best = distanceSq[index];
          const edge = (
            ax: number,
            ay: number,
            bx: number,
            by: number,
            side: number,
          ) => {
            const dx = bx - ax,
              dy = by - ay;
            const t = Math.max(
              0,
              Math.min(
                1,
                ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy),
              ),
            );
            const dist = (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2;
            if (dist >= best || dist > 2) return;
            best = dist;
            a = side === 0 ? 1 - t : side === 2 ? t : 0;
            b = side === 1 ? 1 - t : side === 0 ? t : 0;
            c = 1 - a - b;
          };
          if (w < 0) edge(x0, y0, x1, y1, 0);
          if (u < 0) edge(x1, y1, x2, y2, 1);
          if (v < 0) edge(x2, y2, x0, y0, 2);
          if (best >= distanceSq[index]) continue;
          distanceSq[index] = best;
        }
        for (let d = 0; d < 3; d++)
          points[index * 3 + d] =
            pos.getComponent(i, d) * a +
            pos.getComponent(i + 1, d) * b +
            pos.getComponent(i + 2, d) * c;
      }
  }
  for (let j = 0; j < used.length; j++) {
    if (!used[j] && distanceSq[j] === Infinity) continue;
    const id = key(
      cell(points[3 * j]),
      cell(points[3 * j + 1]),
      cell(points[3 * j + 2]),
    );
    let bin = bins.get(id);
    if (!bin) {
      bin = [];
      bins.set(id, bin);
    }
    bin.push(j);
  }
  return { bins, points, used };
}
