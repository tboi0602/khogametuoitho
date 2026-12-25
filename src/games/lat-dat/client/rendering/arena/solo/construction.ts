import type { Piece } from "../../../../logic/solo/maps/arena";
import type { Shapes } from "../../solid-shapes";

const concrete = "#a5afb3",
  steel = "#516f82",
  rail = "#7893a1",
  edge = "#d1a466";

// Solid matte slabs. No overlapping floor planes or repeating strips at shallow camera angles.
export function worksite(s: Shapes, { kind, at: [x, y, z], size: [w, h, d] }: Piece) {
  if (kind === "cargo") {
    const paint = x > 0 ? "#b87f68" : "#577789";
    s.box(paint, w, h, d, x, y, z);
    for (const side of [-1, 1]) {
      s.box(steel, w + 0.05, h + 0.01, 0.13, x, y, z + (side * d) / 2);
      if (h > 1) s.box(rail, w + 0.07, 0.13, d, x, y + side * (h / 2 - 0.12), z);
    }
    return;
  }
  if (kind === "timber") {
    s.box("#ad8763", w, h, d, x, y, z);
    for (const side of [-1, 1]) {
      s.box(steel, 0.15, h + 0.025, d + 0.04, x + side * w * 0.31, y, z);
      s.box("#936c50", w, 0.045, d + 0.025, x, y + side * h * 0.21, z);
    }
    return;
  }
  if (kind === "girder" || kind === "step") {
    s.box(h > w ? steel : rail, w, h, d, x, y, z);
    return;
  }
  s.box(concrete, w, h, d, x, y, z);
  const top = y + h / 2;
  for (const side of [-1, 1]) {
    s.box(steel, w, 0.3, 0.22, x, top - 0.18, z + (side * d) / 2);
    s.box(steel, 0.22, 0.3, d, x + (side * w) / 2, top - 0.18, z);
    // Four broad corner marks outline the drop without flashing thin lines.
    for (const end of [-1, 1]) {
      const sx = x + side * (w / 2 - 0.34),
        sz = z + end * (d / 2 - 0.34);
      s.box(edge, 2.4, 0.035, 0.34, sx - side * 1.02, top, sz);
      s.box(edge, 0.34, 0.035, 2.04, sx, top, sz - end * 1.19);
    }
  }
}
