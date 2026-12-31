import type { Solid } from "../../../../logic/solo/maps/school/structures";
import type { CampusMesh } from "./campus-mesh";

// A solid yellow plinth with two open rows of concrete breeze blocks.
// The full wall footprint remains impassable, including the openwork.
export function perimeterWall(m: CampusMesh, wall: Solid) {
  const { x, z, w, d, top } = wall;
  const span = Math.max(w, d),
    bays = Math.round(span / 4.8);
  const bay = span / bays,
    cells = Math.round((bay - 0.36) / 0.38);
  const width = (bay - 0.36) / cells,
    rise = 0.38;
  const sill = top - 2 * rise - 0.13;
  const stone = m.weathered("slate"),
    plaster = m.weathered("stucco");
  m.at({ x, z, turn: w > d ? 0 : 1 });
  m.box(plaster, 0, sill / 2, 0, span, sill, 0.25);
  m.box("#bd8d5d", 0, 0.115, 0, span, 0.23, 0.265);
  m.box(stone, 0, sill - 0.041, 0, span, 0.11, 0.32);
  m.box(stone, 0, top - 0.063, 0, span, 0.126, 0.35);
  for (let i = 0; i <= bays; i++) {
    const start = -span / 2 + i * bay;
    m.box(plaster, start, top / 2, 0, 0.36, top, 0.39);
    m.box(stone, start, top + 0.039, 0, 0.44, 0.095, 0.45);
    if (i === bays) break;
    for (let k = 0; k <= 2; k++) m.box("#e3ddc9", start + bay / 2, sill + k * rise, 0, bay - 0.36, 0.062, 0.16);
    for (let j = 0; j < cells; j++) {
      const cx = start + 0.18 + (j + 0.5) * width;
      const concrete = ["#e2decc", "#f2ecd9", "#dcdacb"][(i + j) % 3];
      m.box(concrete, cx - width / 2, sill + rise, 0, 0.056, 2 * rise, 0.158);
      for (const row of [0, 1])
        for (const sign of [-1, 1])
          m.box(
            concrete,
            cx,
            sill + (row + 0.5) * rise,
            0,
            0.067,
            Math.hypot(width, rise) - 0.07,
            sign > 0 ? 0.145 : 0.148,
            0,
            sign * Math.atan2(width, rise),
          );
      if (j % 2 === 0) m.box("#585b56", cx, top + 0.095, 0, 0.024, 0.22, 0.024);
    }
  }
  m.at();
}
