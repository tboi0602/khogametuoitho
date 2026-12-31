import { flagBase, flagDeckDepth, flagDeckTop, flagBedEdge } from "../../../../logic/solo/maps/school/plan";
import { seeded } from "../../../../logic/levels/seeded";
import { surfaceGrid } from "./parametric-surface";
import type { CampusMesh } from "./campus-mesh";

export function flagGardens(m: CampusMesh) {
  const f = flagBase,
    random = seeded(2083),
    rim = m.weathered("slate");
  m.at({ ...f, turn: 0 });
  for (const s of [-1, 1]) {
    // Curved planter with an open stairwell at each end.
    const curve = (v: number, offset: number) => {
      const a = (v - 0.5) * Math.PI * s;
      return [s * (f.stair / 2 + (f.w / 2 - f.stair / 2 - offset) * Math.cos(a)), (f.d / 2 - offset) * Math.sin(a)];
    };
    const steps = 48;
    m.geometry(
      surfaceGrid(1, steps, (u, v) => {
        const [x, z] = curve(v, 0.028);
        return [x, 0.156 * u, z, u, 6 * v];
      }),
      "#898780",
    );
    m.geometry(
      surfaceGrid(1, steps, (u, v) => {
        const [x, z] = curve(v, 0.018 + 0.145 * u);
        return [x, 0.156, z];
      }),
      "#c6bfb1",
    );
    m.geometry(
      surfaceGrid(1, steps, (u, v) => {
        const [x, z] = curve(v, 0.132);
        return [x * (1 - u) + s * f.stair * 0.5 * u, 0.119, z];
      }),
      "#5a462d",
    );
    // Sloped masonry stringers frame each flight. A second pair descends
    // toward the outer arc, separating the two plantings.
    for (const end of [-1, 1]) {
      const run = f.d / 2 - flagDeckDepth / 2;
      const slope = Math.atan2(flagDeckTop - 0.137, run);
      m.box(
        "#cbbeaa",
        s * (f.stair / 2 + 0.145),
        (flagDeckTop + 0.137) / 2,
        end * (f.d / 2 - run / 2),
        0.286,
        0.134,
        Math.hypot(run, flagDeckTop - 0.137),
        end * slope,
      );
      for (const face of [-1, 1])
        m.geometry(
          surfaceGrid(1, 1, (a, v) => {
            const u = end * s * face > 0 ? 1 - a : a;
            return [
              s * (f.stair / 2 + 0.145 + face * 0.14),
              v * (0.14 + u * (flagDeckTop - 0.14)),
              end * (f.d / 2 - run * u),
            ];
          }),
          "#aba297",
        );
      const runOut = 1.72;
      m.box(
        rim,
        s * (f.deck / 2 + runOut / 2),
        0.607,
        end * 0.902,
        Math.hypot(runOut, 0.951),
        0.114,
        0.141,
        0,
        -s * 0.505,
      );
      for (const face of [-1, 1])
        m.geometry(
          surfaceGrid(1, 1, (a, v) => {
            const u = s * face > 0 ? a : 1 - a;
            return [s * (f.deck / 2 + runOut * u), v * (flagDeckTop - u * 0.941), end * 0.902 + face * 0.067];
          }),
          "#898479",
        );
    }
    for (let i = 0; i < 140; i++) {
      const z = (random() - 0.5) * (f.d - 0.55),
        x = f.stair / 2 + 0.244 + (random() * (f.w - f.stair)) / 2;
      if (x > flagBedEdge(z) - 0.248 || (x < f.deck / 2 && Math.abs(z) < flagDeckDepth / 2) || x < 1.15) continue;
      const c =
        (z > 0.92 && s < 0) || (z < -0.92 && s > 0)
          ? ["#95b941", "#b4c841", "#628732"]
          : ["#692e41", "#783752", "#416437"];
      for (let k = 0; k < 3; k++)
        m.petal(c[k % 3], s * x, 0.11, z, 0.2 + random() * 0.24, 0.096, random() * 0.93 + 0.51, i + k * 2.094);
    }
  }
}
