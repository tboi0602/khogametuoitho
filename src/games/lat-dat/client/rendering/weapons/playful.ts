import * as T from "three";
import type { Shapes } from "../solid-shapes";
import type { ItemKind } from "../../../logic/solo/items";
import { INTERACTIVE as a, SCENERY as c } from "../arena/palette";

export function playful(s: Shapes, kind: ItemKind, d: number) {
  const end = d / 2;
  const oval = (color: string, w: number, h: number, l: number, z: number, y = 0) =>
    s.add(new T.SphereGeometry(1, 12, 8).scale(w, h, l), color, 0, y, z);
  const pole = (color: string) => {
    s.add(new T.CylinderGeometry(0.064, 0.084, d - 0.46, 9).rotateX(Math.PI / 2), color, 0, 0, -0.23);
    s.box(a.beamEdge, 0.16, 0.16, 0.48, 0, 0, 0.28 - end);
  };
  switch (kind) {
    case "fish":
      oval("#3988a6", 0.27, 0.21, 0.68, 0.17);
      oval("#dfefe1", 0.225, 0.13, 0.6, 0.18, -0.09);
      for (const side of [-1, 1]) {
        s.add(new T.OctahedronGeometry(0.25).scale(0.7, 0.28, 1.31), "#ff8757", 0.14 * side, 0, -0.63, -0.54 * side);
        s.add(new T.SphereGeometry(0.078, 8, 5), "white", 0.16 * side, 0.092, 0.56);
        s.add(new T.SphereGeometry(0.04, 8, 5), "#11223b", 0.192 * side, 0.145, 0.585);
        s.add(new T.OctahedronGeometry(0.155).scale(0.76, 0.28, 1.3), "#ff8757", 0.235 * side, 0, 0.07);
      }
      break;
    case "slipper":
      oval("#ff812e", 0.26, 0.084, 0.55, 0);
      s.add(
        new T.CylinderGeometry(0.24, 0.24, 0.4, 12, 1, true, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2),
        a.brass,
        0,
        0,
        0.15,
      );
      for (const x of [-0.115, 0, 0.115])
        for (const z of [0.04, 0.165, 0.29])
          s.add(new T.CylinderGeometry(0.034, 0.034, 0.015, 6), a.beamEdge, x, x ? 0.21 : 0.24, z);
      break;
    case "club":
      s.add(new T.CylinderGeometry(0.1, 0.108, 0.78, 8).rotateX(Math.PI / 2), "#fff3db", 0, 0, -0.46);
      oval("#bd5031", 0.41, 0.41, 0.66, 0.25);
      oval("#f9923e", 0.35, 0.33, 0.52, 0.37, 0.105);
      for (const side of [-1, 1]) s.add(new T.SphereGeometry(0.14, 9, 6), "#fff3db", side * 0.092, 0, -0.81);
      break;
    case "broom":
      pole(c.woodDark);
      for (let i = -4; i <= 4; i++)
        s.box(i % 2 ? a.brass : "#f2b14a", 0.095, 0.24, 0.78, i * 0.06, 0, end - 0.41, i * 0.07);
      s.box(a.door, 0.48, 0.28, 0.115, 0, 0, end - 0.65);
      break;
    case "racket":
      pole("#1c7f87");
      s.add(new T.TorusGeometry(0.425, 0.058, 6, 22).scale(1, 1.18, 1).rotateX(Math.PI / 2), "#24c19c", 0, 0, 0.39);
      for (let i = -3; i <= 3; i++) {
        const length = 0.84 * Math.sqrt(1 - (i / 4) ** 2);
        s.box("white", 0.02, 0.02, length * 1.18, i * 0.105, 0, 0.39);
        s.box("white", length, 0.02, 0.02, 0, 0, 0.39 + i * 0.125);
      }
      break;
    case "umbrella":
      pole(a.doorTrim);
      s.add(new T.ConeGeometry(0.28, 1.56, 10).rotateX(Math.PI / 2), "#af61de", 0, 0, 0.26);
      s.add(new T.TorusGeometry(0.17, 0.062, 6, 14, Math.PI).rotateX(-Math.PI / 2), a.brass, 0.17, 0, -0.92);
      s.add(new T.CylinderGeometry(0.2, 0.21, 0.14, 10).rotateX(Math.PI / 2), "#ffe0a1", 0, 0, -0.11);
      break;
    default:
      return false;
  }
  return true;
}
