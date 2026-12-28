import * as T from "three";
import { marks } from "../rider-marks";
import { torso, type Fabric, type Row } from "./fabric";

// Lay small pieces along the actual front/back profile of the shirt. Their
// skin weights and waist correction are identical to those of the fabric.
export function applique(f: Fabric, profile: Row[], back = false) {
  const sign = back ? -1 : 1;
  function surface(x: number, y: number) {
    let i = 1;
    while (i < profile.length - 1 && profile[i][0] < y) i++;
    const a = profile[i - 1],
      b = profile[i];
    const t = T.MathUtils.clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
    const lerp = (k: number) => T.MathUtils.lerp(a[k] ?? 0, b[k] ?? 0, t);
    return lerp(3) + sign * lerp(2) * Math.sqrt(Math.max(0, 1 - (x / lerp(1)) ** 2));
  }
  function vertex(x: number, y: number, color: T.Color, lift: number) {
    return f.point(x * sign, y, surface(x, y) + lift * sign, color, torso);
  }
  function ribbon(color: T.Color, rows: [y: number, x: number, halfWidth: number][], lift = 0.012) {
    let prev = 0;
    const slices = Math.max(1, Math.ceil(Math.max(...rows.map((r) => r[2])) / 0.027));
    function row(y: number, x: number, w: number, first = false) {
      const start = f.count;
      for (let j = 0; j <= slices; j++) {
        const v = vertex(x + w * ((2 * j) / slices - 1), y, color, lift);
        if (!first && j) {
          f.addTriangle(prev + j - 1, prev + j, v - 1);
          f.addTriangle(v - 1, prev + j, v);
        }
      }
      prev = start;
    }
    row(...rows[0], true);
    for (let i = 1; i < rows.length; i++) {
      const a = rows[i - 1],
        b = rows[i];
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.046);
      for (let j = 1; j <= n; j++)
        row(
          T.MathUtils.lerp(a[0], b[0], j / n),
          T.MathUtils.lerp(a[1], b[1], j / n),
          T.MathUtils.lerp(a[2], b[2], j / n),
        );
    }
  }
  function oval(color: T.Color, x: number, y: number, w: number, h = w, lift = 0.024, points = 0, angle = 0) {
    const mid = vertex(x, y, color, lift + 0.005);
    const count = points ? points * 2 : 12;
    const rings = Math.ceil(Math.max(w, h) / 0.052);
    for (let k = 1; k <= rings; k++) {
      const start = f.count;
      for (let i = 0; i < count; i++) {
        const a = (i * 2 * Math.PI) / count;
        const r = ((points && i % 2 ? 0.45 : 1) * k) / rings;
        const u = w * Math.sin(a) * r,
          v = h * Math.cos(a) * r;
        vertex(
          x + u * Math.cos(angle) - v * Math.sin(angle),
          y + u * Math.sin(angle) + v * Math.cos(angle),
          color,
          lift + 0.005 * (1 - k / rings),
        );
        const p = start + i,
          q = start + ((i + 1) % count);
        if (k === 1) f.addTriangle(mid, q, p);
        else {
          f.addTriangle(p - count, q, p);
          f.addTriangle(p - count, q - count, q);
        }
      }
    }
  }
  function text(id: keyof typeof marks, color: T.Color, x: number, y: number, size: number, lift = 0.026) {
    const { vertices, indices } = marks[id];
    const start = f.count;
    for (const [u, v] of vertices) vertex(x + u * size, y + v * size, color, lift);
    for (let i = 0; i < indices.length; i += 3)
      f.addTriangle(start + indices[i], start + indices[i + 1], start + indices[i + 2]);
  }
  return { oval, ribbon, text };
}
export type Applique = ReturnType<typeof applique>;
