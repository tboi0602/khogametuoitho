import * as T from "three";
import type { Shapes } from "../solid-shapes";
import type { ItemKind } from "../../../logic/solo/items";
import { INTERACTIVE as a, SCENERY as c } from "../arena/palette";

const edge = "#e9f5ff",
  jadeBlade = "#6ce8df",
  steel = "#8396ad",
  grip = "#533650";
type Rod = (color: string, top: number, bottom: number, length: number, z: number) => void;

export function arsenal(s: Shapes, kind: ItemKind, d: number, rod: Rod) {
  const end = d / 2;
  const staff = (color: string = c.wood) => {
    rod(color, 0.074, 0.092, d - 0.26, -0.13);
    rod(grip, 0.108, 0.104, 0.48, -end + 0.34);
    rod(a.brass, 0.115, 0.115, 0.08, -end + 0.055);
  };
  // All weapons point along local +Z, matching the hand joint and throw direction.
  switch (kind) {
    case "longsword":
    case "shortsword":
    case "katana":
    case "dagger": {
      const hilt = kind === "dagger" ? 0.34 : kind === "katana" ? 0.68 : kind === "longsword" ? 0.62 : 0.48;
      const base = hilt - end,
        blade = d - hilt,
        gold = kind === "katana" ? a.door : a.brass,
        bladeEdge = kind === "longsword" ? jadeBlade : edge;
      rod(kind === "longsword" ? "#f4c948" : grip, 0.082, 0.082, hilt, -end + hilt / 2);
      rod(kind === "longsword" ? a.door : gold, 0.105, 0.105, 0.085, -end + 0.055);
      if (kind === "katana") rod(gold, 0.185, 0.185, 0.068, base);
      else s.box(kind === "longsword" ? "#8b2f2c" : gold, kind === "dagger" ? 0.38 : kind === "longsword" ? 0.72 : 0.56, 0.16, 0.12, 0, 0, base);
      const segments = kind === "katana" ? 6 : 1;
      const tipLen = kind === "dagger" ? 0.18 : 0.28;
      for (let i = 0; i < segments; i++) {
        const t = (i + 0.5) / segments,
          z = base + (blade - tipLen) * t;
        const x = segments === 1 ? 0 : 0.19 * t * t - 0.06,
          yaw = segments === 1 ? 0 : 0.23 * t;
        const bw = segments === 1 ? (kind === "longsword" ? 0.25 : 0.21) : 0.15;
        s.box(bladeEdge, bw, 0.085, (blade - tipLen) / segments + 0.018, x, 0, z, yaw);
        s.box(steel, 0.078, 0.098, (blade - tipLen) / segments, x, 0, z, yaw);
      }
      s.add(
        new T.ConeGeometry(kind === "longsword" ? 0.15 : 0.13, tipLen, 4).rotateX(Math.PI / 2).scale(1, 0.48, 1),
        bladeEdge,
        segments === 1 ? 0 : 0.14,
        0,
        end - tipLen / 2,
        segments === 1 ? 0 : 0.22,
      );
      break;
    }
    case "axe":
    case "doubleAxe":
      staff(c.woodDark);
      s.box(steel, 0.29, 0.28, 0.52, 0, 0, end - 0.32);
      for (const side of kind === "axe" ? [1] : [-1, 1]) {
        s.add(
          new T.CylinderGeometry(0.41, 0.18, 0.48, 6).rotateZ((-side * Math.PI) / 2).scale(1, 0.3, 1),
          steel,
          0.38 * side,
          0,
          end - 0.39,
        );
        s.box(edge, 0.1, 0.12, 0.72, side * 0.62, 0, end - 0.39);
      }
      rod(a.brass, 0.13, 0.13, 0.1, end - 0.66);
      break;
    case "mallet":
      staff();
      s.add(new T.CylinderGeometry(0.28, 0.28, 0.98, 12).rotateZ(Math.PI / 2), c.wood, 0, 0, end - 0.29);
      for (const side of [-1, 1])
        s.add(new T.CylinderGeometry(0.295, 0.295, 0.09, 12).rotateZ(Math.PI / 2), a.door, side * 0.35, 0, end - 0.29);
      break;
    case "mace":
      staff(a.metal);
      s.add(new T.DodecahedronGeometry(0.35), c.iron, 0, 0, end - 0.38);
      for (let i = 0; i < 8; i++) {
        const t = (i * Math.PI) / 4;
        s.add(
          new T.ConeGeometry(0.105, 0.21, 5).rotateZ(-t),
          a.brass,
          0.32 * Math.sin(t),
          0.32 * Math.cos(t),
          end - 0.38,
        );
      }
      break;
    case "spear":
      // Oversized double-tipped golden-bladed polearm inspired by slapstick arena glaives.
      rod(steel, 0.072, 0.072, d - 0.76, 0);
      rod(grip, 0.095, 0.095, 0.56, -0.45);
      rod(a.brass, 0.11, 0.105, 0.12, end - 0.56);
      s.box(a.brass, 0.22, 0.09, 0.44, 0, 0, end - 0.34);
      s.add(new T.ConeGeometry(0.16, 0.36, 4).rotateX(Math.PI / 2).scale(1, 0.48, 1), "#ffe26a", 0, 0, end - 0.12);
      // Matching golden counterweight blade at the tail end.
      rod(a.brass, 0.1, 0.1, 0.1, -end + 0.44);
      s.add(new T.ConeGeometry(0.13, 0.36, 4).rotateX(-Math.PI / 2).scale(1, 0.48, 1), "#f4c948", 0, 0, -end + 0.18);
      break;
    case "trident":
      staff(a.weight);
      rod(a.brass, 0.115, 0.108, 0.12, end - 0.58);
      s.box(a.brass, 0.76, 0.13, 0.13, 0, 0, end - 0.53);
      for (const x of [-0.32, 0, 0.32]) {
        s.box(steel, 0.095, 0.095, 0.32, x, 0, end - 0.36);
        s.add(new T.ConeGeometry(0.115, 0.4, 5).rotateX(Math.PI / 2), a.brass, x, 0, end - 0.18);
      }
      break;
    case "paddle":
    case "shovel":
      staff();
      s.box(kind === "shovel" ? steel : a.crate, 0.6, 0.14, 0.72, 0, 0, end - 0.38);
      s.box(kind === "shovel" ? edge : a.brass, 0.63, 0.16, 0.12, 0, 0, end - 0.09);
      if (kind === "shovel") s.box(a.door, 0.44, 0.16, 0.13, 0, 0, -end + 0.08);
      else s.box(c.woodDark, 0.085, 0.155, 0.72, 0, 0, end - 0.38);
      break;
    case "wrench":
      staff(steel);
      s.add(new T.TorusGeometry(0.21, 0.095, 6, 14, 4.6).rotateZ(2.42).rotateX(Math.PI / 2), steel, 0, 0, end - 0.22);
      break;
    case "pin":
      rod(c.woodDark, 0.082, 0.082, d, 0);
      rod("#f1bd78", 0.185, 0.185, d - 0.54, 0);
      for (const side of [-1, 1]) rod(a.crateTrim, 0.194, 0.194, 0.062, 0.52 * side);
      break;
    default:
      return false;
  }
  return true;
}
