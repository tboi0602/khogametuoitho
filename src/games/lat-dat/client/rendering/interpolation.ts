import { BODY_STRIDE, packRotation, unpackRotation } from "../../logic/snapshot";

export function blendBodies(a: number[], b: number[], t: number): number[] {
  if (a.length !== b.length) return b;
  const out = new Array<number>(b.length);
  for (let o = 0; o < b.length; o += BODY_STRIDE) {
    for (let k = 0; k < 3; k++) out[o + k] = a[o + k] + (b[o + k] - a[o + k]) * t;
    if (a[o + 3] === b[o + 3]) {
      out[o + 3] = b[o + 3];
      continue;
    }
    // Blend orientations, never the packed codes. Flip for the shorter arc.
    const p = unpackRotation(a[o + 3]), q = unpackRotation(b[o + 3]);
    const dot = p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3];
    const weight = dot < 0 ? t - 1 : 1 - t;
    for (let k = 0; k < 4; k++) p[k] = p[k] * weight + q[k] * t;
    const n = Math.hypot(p[0], p[1], p[2], p[3]);
    out[o + 3] = packRotation(p[0] / n, p[1] / n, p[2] / n, p[3] / n);
  }
  return out;
}
