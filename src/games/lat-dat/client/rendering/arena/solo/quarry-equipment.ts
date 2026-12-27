import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Piece } from "../../../../logic/solo/maps/arena";
import { localPoint } from "../../../../logic/solo/maps/ascent";
import type { Shapes } from "../../solid-shapes";

const brass = "#ffb235",
  steel = "#365568",
  dark = "#1e3b50";
const round = (w: number, h: number, d: number, r = 0.055) => new RoundedBoxGeometry(w, h, d, 1, r);

export function mineCart(s: Shapes, { at: [x, y, z], size: [w, , d] }: Piece) {
  s.add(round(w - 0.18, 0.25, d - 0.19), dark, x, y - 0.31, z);
  const bin = round(w - 0.08, 0.89, d - 0.07, 0.09);
  const pos = bin.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const scale = 0.913 + pos.getY(i) * 0.19;
    pos.setX(i, pos.getX(i) * scale);
    pos.setZ(i, pos.getZ(i) * scale);
  }
  bin.computeVertexNormals();
  s.add(bin, (h) => (h > 0 ? "#25afbc" : "#11637c"), x, y + 0.21, z);
  s.add(round(w, 0.15, d), brass, x, y + 0.65, z);
  s.add(round(w - 0.24, 0.12, d - 0.26), steel, x, y + 0.68, z);
  for (const sign of [-1, 1]) {
    const u = x + sign * w * 0.32;
    s.add(new T.CylinderGeometry(0.11, 0.11, d - 0.34, 8).rotateX(Math.PI / 2), steel, u, 0.36, z);
    for (const side of [-1, 1]) {
      for (const [r, depth, color] of [
        [0.33, 0.18, dark],
        [0.24, 0.2, "#8ba7b5"],
        [0.155, 0.22, steel],
        [0.095, 0.24, brass],
      ] as const)
        s.add(new T.CylinderGeometry(r, r, depth, 12).rotateX(Math.PI / 2), color, u, 0.365, z + side * 0.68);
      s.add(new T.BoxGeometry(0.15, 0.84, 0.083).rotateX(side * 0.16), steel, u, y + 0.2, z + side * 0.78);
      for (const k of [-1, 1])
        s.add(
          new T.CylinderGeometry(0.043, 0.043, 0.056, 6).rotateX(Math.PI / 2),
          "#ffeab1",
          u,
          y + 0.21 + k * 0.24,
          z + side * (0.828 + k * 0.04),
        );
    }
    // Enamel diamond crest on the two long faces.
    for (const [size, depth, color] of [
      [0.42, 0.012, "#fff1ae"],
      [0.29, 0.023, "#16445e"],
      [0.16, 0.035, "#ffbb39"],
    ] as const)
      s.add(
        new T.BoxGeometry(size, size, 0.017).rotateZ(Math.PI / 4).rotateX(sign * 0.16),
        color,
        x,
        y + 0.19,
        z + sign * (0.764 + depth),
      );
    s.add(round(0.25, 0.19, 0.62), steel, x + sign * (w / 2 - 0.12), y - 0.18, z);
  }
}

export function supplyCrate(s: Shapes, p: Piece) {
  const {
    size: [w, h, d],
    yaw,
  } = p;
  const at = (x: number, y: number, z: number) => localPoint(p.at, yaw, x, y, z);
  const planks = ["#c37534", "#da9345", "#e6a353", "#cd8040"];
  s.add(round(w - 0.15, h - 0.06, d - 0.15), "#754027", ...p.at, yaw);
  for (let i = 0; i < 6; i++) {
    const u = (w - 0.17) / 6;
    s.box(planks[i % 4], u - 0.016, 0.085, d - 0.19, ...at((i - 2.5) * u, h / 2 - 0.045, 0), yaw);
  }
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const a = side * (w / 2 - 0.078),
        b = end * (d / 2 - 0.078);
      s.add(round(0.16, h, 0.16, 0.029), steel, ...at(a, 0, b), yaw);
      for (const k of [-1, 1]) {
        s.add(round(0.24, 0.24, 0.24, 0.029), dark, ...at(a, k * (h / 2 - 0.12), b), yaw);
        s.add(
          new T.CylinderGeometry(0.047, 0.047, 0.036, 6).rotateX(Math.PI / 2),
          brass,
          ...at(a, k * (h / 2 - 0.12), b + end * 0.12),
          yaw,
        );
      }
    }
    for (const front of [true, false]) {
      const len = front ? w : d,
        depth = side * ((front ? d : w) / 2 - 0.056),
        angle = front ? yaw : yaw + Math.PI / 2;
      const loc = (y: number, off = 0) => (front ? at(0, y, depth + side * off) : at(depth + side * off, y, 0));
      for (let i = 0; i < 4; i++)
        s.box(planks[i], len - 0.2, (h - 0.28) / 4 - 0.013, 0.054, ...loc(((i - 1.5) * (h - 0.28)) / 4), angle);
      for (const k of [-1, 1]) s.box("#925028", len - 0.18, 0.166, 0.111, ...loc(k * (h / 2 - 0.094)), angle);
      const slope = Math.atan2(h - 0.39, len - 0.34);
      s.add(
        new T.BoxGeometry(Math.hypot(h - 0.39, len - 0.34), 0.163, 0.06).rotateZ(side * slope),
        "#ffd185",
        ...loc(0, 0.047),
        angle,
      );
    }
  }
}

/** Flush brass bezel and two continuous directional arrows in the emissive batch. */
export function minePad(s: Shapes, glow: Shapes, p: Piece) {
  const {
    at,
    yaw,
    size: [w, , d],
  } = p;
  const pos = (x: number, y: number, z: number) => localPoint(at, yaw, x, y, z);
  for (const [inset, height, color] of [
    [0, 0.012, dark],
    [0.11, 0.02, "#cc954d"],
    [0.19, 0.027, "#154e67"],
    [0.31, 0.033, "#0d8891"],
  ] as const) {
    const shape = new T.Shape(),
      a = (w - inset) / 2,
      b = (d - inset) / 2,
      r = 0.22;
    shape.moveTo(-a + r, -b);
    for (const [x, z] of [
      [a - r, -b],
      [a, -b + r],
      [a, b - r],
      [a - r, b],
      [-a + r, b],
      [-a, b - r],
      [-a, -b + r],
    ])
      shape.lineTo(x, z);
    s.add(new T.ShapeGeometry(shape).rotateX(-Math.PI / 2), color, ...pos(0, height, 0), yaw);
  }
  for (const side of [-1, 1]) {
    for (const end of [-1, 1])
      s.add(new T.CylinderGeometry(0.056, 0.056, 0.05, 7), "#ffe498", ...pos(side * 0.79, 0.02, end * 0.79), yaw);
    for (let i = -1; i <= 1; i++) glow.box("#87ffec", 0.055, 0.018, 0.19, ...pos(side * 0.84, 0.04, i * 0.27), yaw);
    const arrow = new T.Shape();
    arrow.moveTo(-0.61, 0.37);
    for (const [x, y] of [
      [0, -0.035],
      [0.61, 0.37],
      [0.61, 0.07],
      [0, -0.35],
      [-0.61, 0.07],
    ])
      arrow.lineTo(x, y);
    glow.add(
      new T.ShapeGeometry(arrow).rotateX(-Math.PI / 2),
      side < 0 ? "#ffd747" : "#fff4ad",
      ...pos(0, 0.043, side * 0.27),
      yaw,
    );
  }
}
