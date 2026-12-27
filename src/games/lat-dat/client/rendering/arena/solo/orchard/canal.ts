import * as T from "three";
import { canalWater } from "./water";
import { solidShapes, type Shapes } from "../../../solid-shapes";
import { BOATS, DITCH_END } from "../../../../../logic/solo/maps/orchard";

export function footbridge(s: Shapes, x: number, width: number) {
  for (let i = 0; i < 7; i++) {
    s.add(
      new T.CylinderGeometry(width / 14, width / 14, 4.38, 8).rotateX(Math.PI / 2),
      i % 2 ? "#ba773b" : "#df9d51",
      x + ((i - 3) * width) / 7,
      -0.04,
      10,
    );
  }
  for (const z of [8.16, 9.88, 11.8]) {
    for (const side of [-1, 1]) {
      const u = x + side * (width / 2 + 0.12);
      s.add(new T.CylinderGeometry(0.073, 0.085, 2.2, 7), "#b27b38", u, -0.03, z);
      for (const y of [0.09, 0.87]) s.add(new T.CylinderGeometry(0.092, 0.092, 0.12, 7), "#694427", u, y, z);
    }
  }
  for (const side of [-1, 1])
    s.add(
      new T.CylinderGeometry(0.074, 0.074, 4.38, 8).rotateX(Math.PI / 2),
      "#f7c165",
      x + side * (width / 2 + 0.12),
      0.92,
      10,
    );
}

// Taper both ends and lift the bow and stern of a xuồng ba lá.
function skiff(x: number, z: number, loaded: boolean) {
  const s = solidShapes();
  for (let i = -10; i <= 10; i++) {
    const t = i / 10,
      w = 0.83 * (1 - 0.95 * t * t),
      rise = 0.36 * t * t;
    s.box("#8c4c2b", 0.3, 0.21, 2 * w, i * 0.28, rise + 0.05, 0);
    for (const sign of [-1, 1]) {
      s.box("#79351f", 0.33, 0.46, 0.09, i * 0.28, 0.19 + rise, sign * w, sign * t * 0.52);
      s.box("#e09247", 0.34, 0.08, 0.12, i * 0.28, 0.44 + rise, sign * w, sign * t * 0.52);
    }
    if (i % 5 === 0) s.box("#b16e3f", 0.41, 0.08, 2 * w, i * 0.28, 0.27 + rise);
  }
  if (loaded)
    for (const u of [-1.15, 0.18, 1.25]) {
      s.add(new T.CylinderGeometry(0.53, 0.35, 0.54, 12), "#dc9d47", u, 0.58, 0);
      for (let i = 0; i < 3; i++)
        s.add(
          new T.TorusGeometry(0.416 + i * 0.054, 0.023, 4, 12).rotateX(Math.PI / 2),
          "#985627",
          u,
          0.54 + i * 0.15,
          0,
        );
      for (let i = 0; i < 7; i++)
        s.add(
          new T.IcosahedronGeometry(0.175, 1),
          i % 2 ? "#ffc717" : "#a8bf33",
          u + Math.cos(i) * 0.29,
          0.88 + (i % 2) * 0.08,
          Math.sin(i) * 0.29,
        );
    }
  const m = s.mesh();
  m.position.set(x, -0.46, z);
  return m;
}

export function canal() {
  const water = canalWater();
  const boats = BOATS.map((b) => skiff(b.x, b.z, b.loaded));
  const ripples = solidShapes();
  for (let i = 0; i < 200; i++) {
    const x = Math.sin(i * 12.671) * (DITCH_END - 0.8),
      z = i % 3 ? 10 + 1.88 * Math.sin(i * 6.47) : 23 + 3 * Math.cos(i);
    if (
      i % 3 === 0
        ? Math.abs(x) < 3.4 && z < 22.2
        : Math.abs(z - 10) < 1.15 || Math.abs(x) < 2 || Math.abs(Math.abs(x) - 10) < 1.45
    )
      continue;
    if (i % 2 === 0) {
      ripples.add(new T.CylinderGeometry(0.28, 0.28, 0.042, 9), "#64ad57", x, -0.37, z);
      if (i % 8 === 0)
        for (let j = 0; j < 6; j++)
          ripples.add(
            new T.OctahedronGeometry(1).scale(0.074, 0.185, 0.087).rotateZ(-0.6),
            j % 2 ? "#ff829f" : "#ffe3dd",
            x + 0.088 * Math.cos(j),
            -0.24,
            z - 0.088 * Math.sin(j),
            j,
          );
    }
  }
  const glints = ripples.mesh();
  glints.castShadow = false;
  const group = new T.Group().add(water.group, ...boats, glints);
  return {
    group,
    update(t: number) {
      water.update(t);
      glints.position.y = -0.025 + 0.017 * Math.sin(t * 1.3);
      glints.position.x = 0.07 * Math.sin(t);
      boats.forEach((boat, i) => {
        boat.position.y = -0.46 + 0.012 * Math.sin(t * 2 + i);
      });
    },
  };
}
