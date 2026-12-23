import * as T from "three";
import type { Solid } from "../../../../logic/maps/geometry";
import type { Scenery } from "../scenery";

export function billiards(s: Scenery, b: Solid) {
  const { x, z } = b,
    y = b.y + b.h / 2,
    wood = 0x74372a,
    dark = 0x41252a,
    gold = 0xe2a143;
  const box = (
    u: number,
    h: number,
    v: number,
    w: number,
    t: number,
    d: number,
    c: number,
  ) => s.box(x + u, y + h, z + v, w, t, d, c);
  box(0, -0.23, 0, 2.08, 0.3, 3.86, wood);
  box(0, -0.31, 0, 2.11, 0.032, 3.89, gold);
  box(0, -0.047, 0, 2.19, 0.09, 3.99, dark);
  box(0, -0.022, 0, 1.96, 0.044, 3.76, 0x118979);
  for (const a of [-1, 1]) {
    box(0, 0.045, a * 1.92, 1.73, 0.098, 0.16, wood);
    box(0, 0.032, a * 1.819, 1.68, 0.068, 0.05, 0x075d58);
    for (const k of [-1, 1]) {
      box(a * 0.8, -0.75, k * 1.6, 0.26, 0.74, 0.26, dark);
      for (const h of [-1.054, -0.47])
        box(a * 0.8, h, k * 1.6, 0.285, 0.055, 0.285, gold);
      box(a * 1.02, 0.045, k * 0.935, 0.16, 0.098, 1.64, wood);
      box(a * 0.919, 0.032, k * 0.935, 0.05, 0.068, 1.61, 0x075d58);
      for (let i = 1; i < 4; i++)
        box(a * 1.02, 0.095, k * i * 0.46, 0.035, 0.005, 0.035, 0xffebbb);
    }
    for (const k of [-1, 0, 1]) {
      const u = a * 0.958,
        v = k * 1.858;
      s.add(
        new T.CylinderGeometry(0.14, 0.14, 0.075, 24),
        x + u,
        y + 0.035,
        z + v,
        gold,
      );
      s.add(
        new T.CylinderGeometry(0.11, 0.11, 0.076, 24),
        x + u,
        y + 0.037,
        z + v,
        0x151323,
      );
    }
  }
  const colors = [
    0xffc32b, 0x1566c8, 0xf53b34, 0x7835b5, 0xff7725, 0x12804e, 0x951838,
  ];
  function ball(u: number, v: number, i: number) {
    const color = i === 0 ? 0xfff3d6 : i === 8 ? 0x151325 : colors[(i - 1) % 7];
    const sphere = (g: T.BufferGeometry, c: number) =>
      s.add(g, x + u, y + 0.064, z + v, c);
    sphere(new T.SphereGeometry(0.064, 18, 12), i > 8 ? 0xfff5dd : color);
    if (i > 8)
      sphere(
        new T.SphereGeometry(
          0.065,
          18,
          8,
          0,
          Math.PI * 2,
          0.88,
          Math.PI - 1.76,
        ),
        color,
      );
    if (i)
      s.add(
        new T.SphereGeometry(0.021, 10, 6).scale(1, 0.23, 1),
        x + u,
        y + 0.126,
        z + v,
        0xfff9e2,
      );
  }
  ball(0.05, 0.92, 0);
  const order = [1, 10, 3, 5, 8, 12, 11, 2, 13, 6, 7, 14, 4, 15, 9];
  for (let i = 0; i < 5; i++)
    for (let j = 0; j <= i; j++)
      ball(
        (j - i / 2) * 0.133,
        -0.61 - i * 0.116,
        order[(i * (i + 1)) / 2 + j],
      );
  for (const a of [-1, 1])
    s.beam(
      [x, y + 0.023, z - 0.434],
      [x + a * 0.425, y + 0.023, z - 1.17],
      0.023,
      0xe2aa58,
    );
  box(0, 0.023, -1.17, 0.875, 0.046, 0.045, 0xe2aa58);
  for (const [start, end, c, r] of [
    [-0.84, -0.56, wood, 0.025],
    [-0.56, -0.26, dark, 0.024],
    [-0.26, -0.2, gold, 0.023],
    [-0.2, 0.89, 0xffd293, 0.018],
    [0.89, 0.94, 0x26629a, 0.017],
  ])
    s.beam(
      [x - 0.68, y + 0.024, z + start],
      [x - 0.68, y + 0.024, z + end],
      r,
      c,
    );
}
