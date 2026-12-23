import type { Solid } from "../../../../logic/maps/geometry";
import type { Scenery } from "../scenery";

// Double-access banks. Recess the carcass behind both fronts so no two
// visible faces share a plane, even when viewed along the row.
export function storage(s: Scenery, b: Solid) {
  const file = b.model === "cabinet",
    across = b.d > b.w && !file;
  const width = across ? b.d : b.w,
    depth = across ? b.w : b.d,
    base = b.y - b.h / 2;
  const brass = 0xe7ad56,
    ink = file ? 0x324952 : 0x482d31;
  const shade = [0x629b8c, 0xe0ad61, 0x70949f][Math.floor(Math.abs(b.x)) % 3];
  function box(
    u: number,
    y: number,
    v: number,
    w: number,
    h: number,
    d: number,
    c: number,
  ) {
    s.box(
      b.x + (across ? v : u) * width,
      base + y * b.h,
      b.z + (across ? u : v) * depth,
      (across ? d : w) * width,
      h * b.h,
      (across ? w : d) * depth,
      c,
    );
  }
  box(0, 0.035, 0, 0.88, 0.07, 0.78, ink);
  box(0, 0.51, 0, 1, 0.91, 0.82, file ? 0xd6c79f : 0x854833);
  box(0, 0.98, 0, 1, 0.04, 0.95, file ? shade : 0x60302b);
  for (const side of [-1, 1]) {
    box(0, 0.51, side * 0.415, 0.94, 0.88, 0.024, ink);
    if (file) {
      for (let i = 0; i < 4; i++) {
        const y = 0.18 + i * 0.22;
        box(0, y, side * 0.444, 0.888, 0.206, 0.05, i === 3 ? shade : 0xffe9bb);
        box(0, y + 0.035, side * 0.471, 0.43, 0.055, 0.012, ink);
        box(0, y + 0.035, side * 0.478, 0.36, 0.037, 0.006, 0xfff3ce);
        box(-0.115, y + 0.035, side * 0.483, 0.08, 0.03, 0.006, shade);
        for (const k of [-1, 1])
          box(k * 0.15, y - 0.035, side * 0.48, 0.05, 0.026, 0.034, ink);
        box(0, y - 0.035, side * 0.49, 0.35, 0.024, 0.02, 0x715347);
      }
    } else {
      for (const k of [-1, 1]) {
        box(k * 0.23, 0.51, side * 0.442, 0.45, 0.86, 0.046, 0xb86b3e);
        box(k * 0.23, 0.53, side * 0.464, 0.375, 0.73, 0.018, 0x683a30);
        box(k * 0.23, 0.53, side * 0.474, 0.353, 0.71, 0.012, 0x28666b);
        for (const y of [0.43, 0.57])
          box(k * 0.058, y, side * 0.488, 0.032, 0.026, 0.022, brass);
        box(k * 0.058, 0.5, side * 0.495, 0.016, 0.15, 0.01, brass);
      }
    }
  }
}
