import * as T from "three";
import {
  gatewayZ,
  stations,
  paintStation,
  deckRadius,
} from "../../../logic/lobby";
import { scenery } from "./scenery";
import { placard } from "./props/placard";

const navy = 0x283053,
  brass = 0xffb340,
  mint = 0x26d6b7,
  pink = 0xf45c73,
  pearl = 0xffefcd;
const paints = [pink, brass, mint, 0x61b0ff, 0x9d78ef];
export function paintStudio(group: T.Group) {
  const s = scenery(group, true);
  for (const desk of stations) {
    const { x, z, w, d } = desk,
      paint = desk === paintStation,
      accent = paint ? pink : mint;
    s.box(x, 0.43, z, w - 0.12, 0.86, d - 0.09, navy);
    s.box(x, 0.16, z, w - 0.05, 0.11, d, accent);
    s.box(x, 0.85, z, w, 0.12, d, brass);
    s.box(x, 0.94, z, w - 0.05, 0.065, d - 0.03, pearl);
    placard(
      group,
      paint ? "XƯỞNG MÀU" : "MÁY TRẠM",
      x,
      0.492,
      z + d / 2,
      1.98,
      paint ? 0x972e58 : 0x10646d,
    );
    for (const sign of [-1, 1]) {
      s.box(x + sign * (w / 2 - 0.09), 1.66, z - 0.41, 0.11, 1.54, 0.13, brass);
      s.glow([x + sign * (w / 2 - 0.09), 2.48, z - 0.41], 0.111);
    }
    for (let i = -4; i <= 4; i++) {
      const u = x + i * 0.26,
        c = i % 2 ? pearl : accent;
      s.box(u, 2.3, z - 0.09, 0.257, 0.105, 0.89, c);
      s.add(
        new T.CylinderGeometry(0.127, 0.127, 0.08, 16).rotateX(Math.PI / 2),
        u,
        2.258,
        z + 0.335,
        c,
      );
    }
    if (paint) {
      s.box(x, 1.53, z - 0.25, 1.21, 1.07, 0.09, navy);
      s.box(x, 1.05, z - 0.19, 0.32, 0.18, 0.17, brass);
      s.box(x, 1.53, z - 0.19, 1.12, 0.977, 0.044, pearl);
      for (const [i, color] of paints.entries()) {
        const u = x + (i - 2) * 0.35;
        s.add(
          new T.CylinderGeometry(0.14, 0.124, 0.22, 16),
          u,
          1.085,
          z + 0.23,
          color,
        );
        s.add(
          new T.CylinderGeometry(0.15, 0.15, 0.045, 16),
          u,
          1.2,
          z + 0.23,
          navy,
        );
        s.add(
          new T.CylinderGeometry(0.124, 0.124, 0.016, 16),
          u,
          1.228,
          z + 0.23,
          color,
        );
        s.add(
          new T.SphereGeometry(0.156, 12, 8).scale(1, 1, 0.2),
          x + (i - 2) * 0.164,
          1.59 + 0.16 * Math.sin(i * 2),
          z - 0.155,
          color,
        );
      }
    } else {
      s.box(x, 1.05, z - 0.19, 0.32, 0.18, 0.17, brass);
      s.box(x, 1.53, z - 0.19, 1.59, 0.94, 0.24, navy);
      s.box(x, 1.54, z - 0.06, 1.41, 0.753, 0.05, 0x124562);
      for (let i = -4; i <= 4; i++) {
        const h = 0.13 + 0.07 * ((i * i + 4) % 6);
        s.box(
          x + i * 0.135,
          1.29 + h / 2,
          z - 0.025,
          0.094,
          h,
          0.035,
          paints[4 - Math.abs(i)],
        );
      }
      s.box(x, 1.021, z + 0.28, 1.18, 0.1, 0.36, navy);
      for (let i = -3; i <= 3; i++)
        s.box(x + 0.145 * i, 1.085, z + 0.28, 0.11, 0.05, 0.15, mint);
    }
  }
  // Gold portal and oversized coloured pencils on the outer rim.
  for (const [r, t, c] of [
    [1.65, 0.19, navy],
    [1.49, 0.059, brass],
    [1.83, 0.046, brass],
  ])
    s.add(new T.TorusGeometry(r, t, 10, 72), 0, 1.24, gatewayZ, c);
  for (let i = 0; i <= 16; i++) {
    const a = (i * Math.PI) / 16;
    s.glow(
      [1.655 * Math.cos(a), 1.24 + 1.655 * Math.sin(a), gatewayZ + 0.19],
      0.061,
    );
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const x = sign * (2.2 + i * 0.59),
        z = -Math.sqrt(7.6 ** 2 - x * x),
        h = [2.1, 2.72, 1.9, 1.46, 1.1][i],
        c = paints[sign > 0 ? i : 4 - i];
      s.add(
        new T.CylinderGeometry(0.292, 0.292, h + 0.6, 6),
        x,
        h / 2 - 0.3,
        z,
        c,
      );
      s.add(
        new T.CylinderGeometry(0.091, 0.292, 0.43, 6),
        x,
        h + 0.215,
        z,
        pearl,
      );
      s.add(new T.ConeGeometry(0.091, 0.195, 6), x, h + 0.527, z, c);
      s.add(new T.CylinderGeometry(0.303, 0.303, 0.12, 6), x, 0.4, z, brass);
    }
  }
  for (let i = 2; i < 18; i++) {
    const point = (j: number, y: number) => [
      Math.sin((j * Math.PI) / 10) * (deckRadius - 0.17),
      y,
      -Math.cos((j * Math.PI) / 10) * (deckRadius - 0.17),
    ];
    for (const y of [0.15, 0.35])
      s.beam(point(i, y), point(i + 1, y), 0.023, brass);
  }
  // Floating islands around the deck, at several depths below the skyline.
  for (let i = 0; i < 32; i++) {
    const a = i * 2.4,
      r = 14 + (i % 6) * 2.8;
    for (let k = -1; k <= 1; k++)
      s.add(
        new T.SphereGeometry(1, 12, 8).scale(2.3, 1.3, 1.8),
        r * Math.sin(a) + k * 1.98,
        -2.5 - (i % 5) - Math.abs(k) * 0.87,
        r * Math.cos(a),
        i % 2 ? 0xbb93de : 0x8886da,
      );
  }
  s.flush();
}
