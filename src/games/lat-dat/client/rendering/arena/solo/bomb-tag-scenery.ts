import * as T from "three";
import { seeded } from "../../../../logic/levels/seeded";
import { railOffset, type BombMineSpec } from "../../../../logic/solo/maps/bomb-tag";
import type { Shapes } from "../../solid-shapes";

const iron = "#38546a",
  timber = "#9a5936",
  gold = "#f3a533";

function headframe(s: Shapes, x: number, y: number, z: number) {
  for (const side of [-1, 1]) {
    s.box(timber, 0.62, 5, 0.62, x + side * 1.8, y + 2.5, z);
    s.box(iron, 0.77, 0.48, 0.77, x + side * 1.8, y + 0.28, z);
    s.add(new T.BoxGeometry(0.35, 2.2, 0.36).rotateZ(-side * 0.77), "#c68141", x + side * 1.05, y + 4, z);
  }
  s.box(timber, 5.4, 0.55, 0.74, x, y + 5.2, z);
  s.box("#f06a39", 5.8, 0.28, 1.15, x, y + 5.6, z);
  for (const side of [-1, 1]) {
    s.add(new T.CylinderGeometry(0.67, 0.67, 0.26, 12).rotateX(Math.PI / 2), iron, x, y + 5.5, z + side * 0.56);
    s.add(new T.CylinderGeometry(0.39, 0.39, 0.28, 12).rotateX(Math.PI / 2), gold, x, y + 5.5, z + side * 0.6);
    s.box(iron, 0.065, 2.65, 0.065, x + side * 0.54, y + 3.7, z);
  }
  s.box(gold, 1.7, 0.95, 1.4, x, y + 2, z);
  s.box(iron, 1.85, 0.15, 1.55, x, y + 2.41, z);
  for (let i = -1; i <= 1; i++)
    s.add(new T.IcosahedronGeometry(0.44, 0), i ? "#49d8e3" : "#57a1de", x + i * 0.42, y + (i ? 2.45 : 2.66), z);
}

// The suspension cable, pennants and timber posts stay entirely above the quarry rim.
function pennants(s: Shapes, half: number, h: number, side: number) {
  const colors = ["#ed593e", "#fbc23a", "#16b7c8", "#fff5dc"];
  const span = half * 0.8,
    z = side * (half + 0.6);
  for (let j = 0; j < 3; j++) {
    const x = (j - 1) * span;
    s.box(timber, 0.24, 3.3, 0.24, x, h + 1.65, z);
    s.add(new T.SphereGeometry(0.21, 8, 6), gold, x, h + 3.36, z);
    if (j === 2) continue;
    const count = Math.round(span / 1.32);
    const height = (t: number) => h + 3.04 - Math.sin(t * Math.PI) * 1.56;
    for (let i = 0; i < count; i++) {
      const a = height(i / count),
        b = height((i + 1) / count);
      const angle = Math.atan2(b - a, span / count),
        u = x + (span * (i + 0.5)) / count;
      s.add(
        new T.BoxGeometry(Math.hypot(b - a, span / count) + 0.015, 0.064, 0.064).rotateZ(angle),
        timber,
        u,
        (a + b) / 2,
        z,
      );
      const flag = new T.CylinderGeometry(0.5, 0.025, 0.93, 4).scale(1, 1, 0.08).translate(0, -0.465, 0).rotateZ(angle);
      s.add(flag, colors[(i + j) % colors.length], u, (a + b) / 2, z);
    }
  }
}

// Only scenery beyond the playable rim is decorative. Tracks and pebbles are flush decals.
export function quarryScenery(s: Shapes, { half, wallH }: BombMineSpec) {
  const random = seeded(415);
  for (const sign of [-1, 1]) {
    const z = sign * railOffset(half);
    for (let i = -half + 0.5; i < half; i += 1.04) s.box("#926043", 0.27, 0.03, 2.1, i, 0.003, z);
    for (const side of [-1, 1]) {
      s.box(iron, half * 2, 0.036, 0.15, 0, 0.02, z + side * 0.67);
      s.box("#b4ced5", half * 2, 0.015, 0.083, 0, 0.042, z + side * 0.67);
    }
    pennants(s, half, wallH, sign);
    headframe(s, sign * half * 0.46, wallH, sign * (half + 1.45));
  }
  for (let i = 0; i < half * 13; i++) {
    const x = (random() * 2 - 1) * half,
      z = (random() * 2 - 1) * half;
    const radius = 0.05 + random() ** 3 * 0.71;
    if (Math.abs(z) < 2.3 || Math.abs(Math.abs(z) - railOffset(half)) < 1.2) continue;
    s.add(
      new T.CircleGeometry(radius, 7).rotateX(-Math.PI / 2).scale(1, 1, 0.57),
      i % 3 ? "#e9bc7d" : "#ffdf9e",
      x,
      0.016,
      z,
      random() * Math.PI,
    );
  }
  // Scatter pebbles, tufts and ground colour along the edges of the working pit.
  for (let side = 0; side < 4; side++) {
    const yaw = (side * Math.PI) / 2,
      cos = Math.cos(yaw),
      sin = Math.sin(yaw);
    for (let i = -half + 1; i < half; i += 1.04 + random() * 1.46) {
      const x = i * cos + (half - 0.31) * sin,
        z = (half - 0.31) * cos - i * sin;
      if (Math.abs(Math.abs(z) - railOffset(half)) < 1.36) continue;
      s.add(new T.CircleGeometry(1.74, 9).rotateX(-Math.PI / 2).scale(1, 1, 0.48), "#dfb371", x, 0.022, z, yaw);
      for (let j = 0; j < 5; j++) {
        const k = 0.11 + random() * 0.2,
          u = random() - 0.5;
        s.add(
          new T.DodecahedronGeometry(k).scale(1.16, 0.78, 1),
          j % 2 ? "#b16a49" : "#c68a56",
          x + u * cos,
          0.025,
          z - u * sin,
        );
        s.add(
          new T.IcosahedronGeometry(1, 0).scale(0.13, k * 1.6, 0.15).rotateZ(u * 1.4),
          j % 2 ? "#7ca941" : "#c0cc52",
          x + u * cos - 0.21 * sin,
          0.11,
          z - u * sin - 0.21 * cos,
          yaw,
        );
      }
    }
    for (let i = -half; i < half; i += 3.4) {
      const distance = half + 6 + random() * 2;
      const x = i * cos + distance * sin,
        z = distance * cos - i * sin;
      const h = 1.8 + random() * 4;
      s.add(
        new T.DodecahedronGeometry(1, 0).scale(4.5, h, 4.5),
        i % 2 < 1 ? "#e2a573" : "#cf8659",
        x,
        wallH - 1,
        z,
        yaw,
      );
      if (random() < 0.45) continue;
      s.add(new T.CylinderGeometry(0.18, 0.31, 3.6, 7), timber, x, wallH + h - 0.2, z);
      for (let j = -1; j <= 1; j++) {
        s.add(
          new T.IcosahedronGeometry(j ? 1.38 : 1.95, 1).scale(1, 1.12, 1),
          ["#71b755", "#9dcc50", "#46a871"][j + 1],
          x + j * 1.22,
          wallH + h + (j ? 1.2 : 2),
          z,
        );
      }
    }
    for (let i = -3; i <= 3; i++) {
      const distance = half + 34 + random() * 16;
      s.add(
        new T.DodecahedronGeometry(1, 1).scale(16, 10 + random() * 20, 15),
        i % 2 ? "#82bbad" : "#82b4c5",
        i * 18 * cos + distance * sin,
        -6,
        distance * cos - i * 18 * sin,
      );
    }
  }
}
