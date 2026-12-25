import * as T from "three";
import type { Shapes } from "../solid-shapes";
import type { ItemKind } from "../../../logic/solo/items";
import { INTERACTIVE as a, SCENERY as c } from "../arena/palette";

const edge = "#e9f5ff",
  steel = "#8396ad",
  grip = "#533650";
type Rod = (color: string, top: number, bottom: number, length: number, z: number) => void;

export function arsenal(s: Shapes, kind: ItemKind, d: number, rod: Rod) {
  const end = d / 2;
  const staff = (color: string = c.wood) => {
    rod(color, 0.052, 0.065, d - 0.18, -0.09);
    rod(grip, 0.076, 0.074, 0.33, -end + 0.23);
    rod(a.brass, 0.08, 0.08, 0.055, -end + 0.035);
  };
  // All weapons point along local +Z, matching the hand joint and throw direction.
  switch (kind) {
    case "longsword":
    case "shortsword":
    case "katana":
    case "dagger": {
      const hilt = kind === "dagger" ? 0.23 : kind === "katana" ? 0.46 : 0.36;
      const base = hilt - end,
        blade = d - hilt,
        gold = kind === "katana" ? a.door : a.brass;
      rod(grip, 0.055, 0.055, hilt, -end + hilt / 2);
      rod(gold, 0.069, 0.069, 0.055, -end + 0.035);
      if (kind === "katana") rod(gold, 0.125, 0.125, 0.045, base);
      else s.box(gold, kind === "dagger" ? 0.26 : 0.46, 0.11, 0.085, 0, 0, base);
      const segments = kind === "katana" ? 6 : 1;
      for (let i = 0; i < segments; i++) {
        const t = (i + 0.5) / segments,
          z = base + (blade - 0.14) * t;
        const x = segments === 1 ? 0 : 0.12 * t * t - 0.04,
          yaw = segments === 1 ? 0 : 0.22 * t;
        s.box(edge, segments === 1 ? 0.16 : 0.1, 0.058, (blade - 0.14) / segments + 0.012, x, 0, z, yaw);
        s.box(steel, 0.052, 0.067, (blade - 0.14) / segments, x, 0, z, yaw);
      }
      s.add(
        new T.ConeGeometry(0.092, 0.17, 4).rotateX(Math.PI / 2).scale(1, 0.45, 1),
        edge,
        segments === 1 ? 0 : 0.09,
        0,
        end - 0.085,
        segments === 1 ? 0 : 0.21,
      );
      break;
    }
    case "axe":
    case "doubleAxe":
      staff(c.woodDark);
      s.box(steel, 0.2, 0.19, 0.35, 0, 0, end - 0.21);
      for (const side of kind === "axe" ? [1] : [-1, 1]) {
        s.add(
          new T.CylinderGeometry(0.28, 0.12, 0.33, 6).rotateZ((-side * Math.PI) / 2).scale(1, 0.29, 1),
          steel,
          0.26 * side,
          0,
          end - 0.27,
        );
        s.box(edge, 0.07, 0.08, 0.49, side * 0.43, 0, end - 0.27);
      }
      rod(a.brass, 0.09, 0.09, 0.07, end - 0.44);
      break;
    case "mallet":
      staff();
      s.add(new T.CylinderGeometry(0.19, 0.19, 0.66, 12).rotateZ(Math.PI / 2), c.wood, 0, 0, end - 0.19);
      for (const side of [-1, 1])
        s.add(new T.CylinderGeometry(0.2, 0.2, 0.06, 12).rotateZ(Math.PI / 2), a.door, side * 0.23, 0, end - 0.19);
      break;
    case "mace":
      staff(a.metal);
      s.add(new T.DodecahedronGeometry(0.235), c.iron, 0, 0, end - 0.26);
      for (let i = 0; i < 8; i++) {
        const t = (i * Math.PI) / 4;
        s.add(
          new T.ConeGeometry(0.072, 0.14, 5).rotateZ(-t),
          a.brass,
          0.215 * Math.sin(t),
          0.215 * Math.cos(t),
          end - 0.26,
        );
      }
      break;
    case "spear":
    case "trident":
      staff(kind === "spear" ? c.woodDark : a.weight);
      rod(a.brass, 0.078, 0.072, 0.08, end - 0.39);
      if (kind === "trident") s.box(a.brass, 0.5, 0.09, 0.09, 0, 0, end - 0.36);
      for (const x of kind === "spear" ? [0] : [-0.21, 0, 0.21]) {
        s.box(steel, 0.065, 0.065, 0.2, x, 0, end - 0.25);
        s.add(
          new T.ConeGeometry(kind === "trident" ? 0.078 : 0.12, 0.26, 5).rotateX(Math.PI / 2),
          kind === "trident" ? a.brass : edge,
          x,
          0,
          end - 0.13,
        );
      }
      break;
    case "paddle":
    case "shovel":
      staff();
      s.box(kind === "shovel" ? steel : a.crate, 0.39, 0.095, 0.46, 0, 0, end - 0.24);
      s.box(kind === "shovel" ? edge : a.brass, 0.41, 0.11, 0.08, 0, 0, end - 0.06);
      if (kind === "shovel") s.box(a.door, 0.29, 0.11, 0.09, 0, 0, -end + 0.05);
      else s.box(c.woodDark, 0.055, 0.106, 0.46, 0, 0, end - 0.24);
      break;
    case "wrench":
      staff(steel);
      s.add(new T.TorusGeometry(0.134, 0.061, 6, 14, 4.6).rotateZ(2.42).rotateX(Math.PI / 2), steel, 0, 0, end - 0.14);
      break;
    case "pin":
      rod(c.woodDark, 0.054, 0.054, d, 0);
      rod("#f1bd78", 0.126, 0.126, d - 0.36, 0);
      for (const side of [-1, 1]) rod(a.crateTrim, 0.131, 0.131, 0.041, 0.32 * side);
      break;
    default:
      return false;
  }
  return true;
}
