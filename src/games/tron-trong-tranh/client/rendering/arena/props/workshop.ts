import * as T from "three";
import type { Solid } from "../../../../logic/maps/geometry";
import type { Scenery } from "../scenery";
import { billiards } from "./billiards";
import { storage } from "./storage";

export function workshop(s: Scenery, b: Solid) {
  const { x, y, z, w, h, d, model } = b;
  const ink = 0x263747,
    gold = 0xffb747,
    cream = 0xffebc6,
    teal = 0x28888a,
    red = 0xc74032;
  const box = (
    u: number,
    v: number,
    t: number,
    a: number,
    l: number,
    c: number,
    color: number,
  ) =>
    s.box(
      x + u * w,
      y + (v - 0.5) * h,
      z + t * d,
      a * w,
      l * h,
      c * d,
      color,
      "grain",
    );
  const round = (
    bottom: number,
    top: number,
    r: number,
    color: number,
    upper = r,
  ) =>
    s.add(
      new T.CylinderGeometry(upper, r, top - bottom, 28).scale(w, h, d),
      x,
      y + ((top + bottom) / 2 - 0.5) * h,
      z,
      color,
    );
  switch (model) {
    case "apple": {
      s.add(
        new T.SphereGeometry(1, 16, 10).scale(w * 0.5, h * 0.5, d * 0.5),
        x,
        y,
        z,
        b.color,
      );
      s.add(
        new T.SphereGeometry(1, 10, 6).scale(0.146, 0.029, 0.07).rotateZ(0.38),
        x + 0.14,
        y + h / 2 + 0.088,
        z,
        0x47943c,
      );
      break;
    }
    case "cabinet":
    case "wardrobe":
      storage(s, b);
      break;
    case "pool_table":
      billiards(s, b);
      break;
    case "pot":
    case "goblet": {
      const pot = model === "pot";
      const path = pot
        ? [
            [0, 0],
            [0.35, 0],
            [0.37, 0.04],
            [0.45, 0.75],
            [0.49, 0.77],
            [0.5, 0.95],
            [0.48, 1],
            [0.396, 1],
            [0.385, 0.95],
            [0.34, 0.16],
            [0.3, 0.12],
            [0, 0.12],
          ]
        : [
            [0, 0],
            [0.325, 0],
            [0.315, 0.06],
            [0.09, 0.1],
            [0.09, 0.54],
            [0.32, 0.59],
            [0.45, 0.69],
            [0.48, 0.97],
            [0.46, 1],
            [0.4, 1],
            [0.35, 0.72],
            [0, 0.7],
          ];
      s.add(
        new T.LatheGeometry(
          path.map(([r, t]) => new T.Vector2(r, t)),
          32,
        ).scale(w, h, d),
        x,
        y - h / 2,
        z,
        pot ? 0xc35b38 : gold,
      );
      if (pot) {
        for (const [v, r, c] of [
          [0.25, 0.407, cream],
          [0.64, 0.45, teal],
          [0.71, 0.455, cream],
          [0.89, 0.5, gold],
        ])
          s.add(
            new T.TorusGeometry(r, 0.023, 6, 32)
              .rotateX(Math.PI / 2)
              .scale(w, h, d),
            x,
            y + (v - 0.5) * h,
            z,
            c,
          );
      } else round(0.22, 0.33, 0.113, teal);
      break;
    }
    case "field_pack":
    case "case": {
      const pack = model === "field_pack",
        body = pack ? 0x477058 : red;
      box(0, 0.46, 0, 1, 0.92, 0.8, body);
      for (const sign of [-1, 1]) {
        box(
          sign * 0.499,
          0.41,
          0,
          0.04,
          0.38,
          0.47,
          pack ? 0x77915a : 0x882e2c,
        );
        box(sign * 0.513, 0.584, 0, 0.029, 0.05, 0.48, gold);
      }
      for (const sign of [-1, 1]) {
        box(
          0,
          0.378,
          sign * 0.409,
          0.84,
          0.47,
          0.18,
          pack ? 0x789659 : 0x973731,
        );
        box(0, 0.58, sign * 0.495, 0.76, 0.036, 0.01, ink);
        for (const k of [-1, 1]) {
          box(k * 0.262, 0.645, sign * 0.416, 0.085, 0.485, 0.05, 0x643d2e);
          box(k * 0.262, 0.62, sign * 0.454, 0.107, 0.088, 0.038, gold);
        }
        box(sign * 0.155, 0.934, 0, 0.06, 0.119, 0.1, ink);
      }
      box(0, 0.974, 0, 0.37, 0.052, 0.13, ink);
      break;
    }
    case "finned_motor": {
      box(0, 0.08, 0, 1, 0.16, 1, ink);
      box(0, 0.28, 0, 0.59, 0.3, 0.71, teal);
      const rotor = (front: number, r: number, length: number, c: number) =>
        s.add(
          new T.CylinderGeometry(r, r, length, 24)
            .rotateX(Math.PI / 2)
            .scale(w, h, d),
          x,
          y + 0.05 * h,
          z + front * d,
          c,
        );
      rotor(0, 0.36, 0.76, teal);
      for (let i = 0; i < 16; i++) {
        const a = (Math.PI * i) / 8;
        s.add(
          new T.BoxGeometry(0.034, 0.104, 0.64).rotateZ(a).scale(w, h, d),
          x - 0.386 * w * Math.sin(a),
          y + h * (0.05 + 0.386 * Math.cos(a)),
          z,
          0x28526a,
        );
      }
      for (const k of [-1, 1]) {
        rotor(k * 0.38, 0.4, 0.07, gold);
        rotor(k * 0.42, 0.32, 0.05, ink);
        rotor(k * 0.459, 0.13, 0.082, 0x92b7c7);
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          s.add(
            new T.BoxGeometry(0.034, 0.177, 0.025).rotateZ(a).scale(w, h, d),
            x - 0.222 * w * Math.sin(a),
            y + h * (0.05 + 0.222 * Math.cos(a)),
            z + k * 0.45 * d,
            0x62acaf,
          );
        }
      }
      break;
    }
    case "drum":
    case "vessel": {
      const tank = model === "vessel";
      round(0.012, 0.975, 0.471, tank ? teal : 0xc34c26);
      for (const t of [0, 0.28, 0.68, 0.953])
        round(t, t + 0.047, 0.5, t === 0.68 ? gold : ink);
      round(0.976, 0.99, 0.44, 0x819697);
      for (const k of [-1, 1]) {
        box(0, 0.502, k * 0.471, 0.28, 0.206, 0.021, cream);
        box(0, 0.502, k * 0.486, 0.17, 0.096, 0.014, tank ? teal : ink);
      }
      break;
    }
    case "toilet": {
      box(0, 0.65, -0.35, 0.86, 0.7, 0.28, cream);
      box(0, 0.96, -0.35, 0.91, 0.08, 0.3, 0xf7fcff);
      round(0, 0.38, 0.26, cream, 0.21);
      s.add(
        new T.CylinderGeometry(0.475, 0.2, 0.29, 28).scale(w, h, d * 0.74),
        x,
        y - 0.035 * h,
        z + 0.11 * d,
        cream,
      );
      s.add(
        new T.CylinderGeometry(0.39, 0.39, 0.025, 28).scale(w, h, d * 0.74),
        x,
        y + 0.114 * h,
        z + 0.11 * d,
        0x5ea4ae,
      );
      s.add(
        new T.TorusGeometry(0.4, 0.095, 10, 32)
          .rotateX(Math.PI / 2)
          .scale(w, h, d * 0.74),
        x,
        y + 0.14 * h,
        z + 0.11 * d,
        0xffffff,
      );
      break;
    }
    default:
      return false;
  }
  return true;
}
