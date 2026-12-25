import * as T from "three";
import type { Shapes } from "../solid-shapes";
import type { ItemKind } from "../../../logic/solo/items";
import { INTERACTIVE as a, SCENERY as c } from "../arena/palette";

export function playful(s: Shapes, kind: ItemKind, d: number) {
  const end = d / 2;
  const oval = (color: string, w: number, h: number, l: number, z: number, y = 0) =>
    s.add(new T.SphereGeometry(1, 12, 8).scale(w, h, l), color, 0, y, z);
  const pole = (color: string) => {
    s.add(new T.CylinderGeometry(0.043, 0.056, d - 0.32, 9).rotateX(Math.PI / 2), color, 0, 0, -0.16);
    s.box(a.beamEdge, 0.11, 0.11, 0.32, 0, 0, 0.19 - end);
  };
  switch (kind) {
    case "fish":
      oval("#3988a6", 0.18, 0.14, 0.43, 0.11);
      oval("#dfefe1", 0.15, 0.085, 0.38, 0.12, -0.061);
      for (const side of [-1, 1]) {
        s.add(new T.OctahedronGeometry(0.16).scale(0.7, 0.28, 1.31), "#ff8757", 0.09 * side, 0, -0.395, -0.54 * side);
        s.add(new T.SphereGeometry(0.051, 8, 5), "white", 0.105 * side, 0.061, 0.36);
        s.add(new T.SphereGeometry(0.026, 8, 5), "#11223b", 0.126 * side, 0.096, 0.375);
        s.add(new T.OctahedronGeometry(0.1).scale(0.76, 0.28, 1.3), "#ff8757", 0.155 * side, 0, 0.045);
      }
      break;
    case "slipper":
      oval("#ff812e", 0.167, 0.054, 0.344, 0);
      s.add(
        new T.CylinderGeometry(0.153, 0.153, 0.26, 12, 1, true, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2),
        a.brass,
        0,
        0,
        0.094,
      );
      for (const x of [-0.075, 0, 0.075])
        for (const z of [0.027, 0.105, 0.183])
          s.add(new T.CylinderGeometry(0.022, 0.022, 0.01, 6), a.beamEdge, x, x ? 0.135 : 0.155, z);
      break;
    case "club":
      s.add(new T.CylinderGeometry(0.065, 0.07, 0.52, 8).rotateX(Math.PI / 2), "#fff3db", 0, 0, -0.3);
      oval("#bd5031", 0.27, 0.27, 0.43, 0.16);
      oval("#f9923e", 0.23, 0.22, 0.34, 0.24, 0.07);
      for (const side of [-1, 1]) s.add(new T.SphereGeometry(0.091, 9, 6), "#fff3db", side * 0.06, 0, -0.53);
      break;
    case "broom":
      pole(c.woodDark);
      for (let i = -4; i <= 4; i++)
        s.box(i % 2 ? a.brass : "#f2b14a", 0.063, 0.16, 0.52, i * 0.04, 0, end - 0.27, i * 0.07);
      s.box(a.door, 0.32, 0.19, 0.076, 0, 0, end - 0.43);
      break;
    case "racket":
      pole("#1c7f87");
      s.add(new T.TorusGeometry(0.284, 0.039, 6, 22).scale(1, 1.18, 1).rotateX(Math.PI / 2), "#24c19c", 0, 0, 0.252);
      for (let i = -3; i <= 3; i++) {
        const length = 0.56 * Math.sqrt(1 - (i / 4) ** 2);
        s.box("white", 0.014, 0.014, length * 1.18, i * 0.07, 0, 0.252);
        s.box("white", length, 0.014, 0.014, 0, 0, 0.252 + i * 0.083);
      }
      break;
    case "umbrella":
      pole(a.doorTrim);
      s.add(new T.ConeGeometry(0.18, 1.01, 10).rotateX(Math.PI / 2), "#af61de", 0, 0, 0.17);
      s.add(new T.TorusGeometry(0.112, 0.041, 6, 14, Math.PI).rotateX(-Math.PI / 2), a.brass, 0.11, 0, -0.59);
      s.add(new T.CylinderGeometry(0.133, 0.14, 0.09, 10).rotateX(Math.PI / 2), "#ffe0a1", 0, 0, -0.07);
      break;
    default:
      return false;
  }
  return true;
}
