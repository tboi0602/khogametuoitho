import { arsenal } from "./arsenal";
import { explosiveModel } from "./explosive-models";
import { playful } from "./playful";
import * as T from "three";
import { items, type ItemKind } from "../../../logic/solo/items";
import { solidShapes } from "../solid-shapes";
import { INTERACTIVE as a, SCENERY as c } from "../arena/palette";

export function weaponMesh(kind: ItemKind) {
  const s = solidShapes(),
    [w, h, d] = items[kind].size;
  function rod(color: string, r1: number, r2: number, len: number, z: number) {
    s.add(new T.CylinderGeometry(r1, r2, len, 10).rotateX(Math.PI / 2), color, 0, 0, z);
  }
  if (arsenal(s, kind, d, rod) || explosiveModel(s, kind, d, rod) || playful(s, kind, d)) return s.mesh();
  switch (kind) {
    case "coal":
      s.add(new T.DodecahedronGeometry(0.276).scale(1, 0.856, 1), y => y > 0.075 ? "#48516a" : "#222437");
      for (const x of [-0.094, 0.057]) s.box("#ff963f", 0.062, 0.043, 0.079, x, 0.097, 0.2);
      break;
    case "pebble":
    case "boulder":
      s.add(new T.DodecahedronGeometry(w / 2, 1), kind === "pebble" ? a.metal : c.iron);
      s.box(a.brass, w * 0.82, 0.08, w * 0.82);
      break;
    case "quarryCrate":
      s.box("#b86932", w - 0.02, h - 0.02, d - 0.02);
      for (const side of [-1, 1]) {
        s.box("#ffbf61", w, 0.08, d, 0, side * (h / 2 - 0.04), 0);
        s.box("#365568", 0.064, h + 0.01, d + 0.01, side * 0.21);
        s.add(new T.BoxGeometry(0.5, 0.069, 0.033).rotateZ(side * 0.79), "#ffdc8a", 0, 0, side * (d / 2 - 0.008));
        s.add(new T.BoxGeometry(0.6, 0.069, 0.033).rotateZ(-side * 0.67), "#ffdc8a", side * (w / 2 - 0.008), 0, 0, Math.PI / 2);
      }
      break;
    case "crate": {
      s.box(a.crate, w, h, d);
      const off = w / 2 - 0.08;
      for (const x of [-off, off])
        for (const y of [-off, off]) {
          s.box(a.crateTrim, 0.13, 0.13, d + 0.05, x, y);
          s.box(a.crateTrim, w + 0.05, 0.13, 0.13, 0, x, y);
          s.box(a.crateTrim, 0.13, h + 0.05, 0.13, x, 0, y);
        }
      break;
    }
    case "brick":
      s.box(a.door, w, h, d);
      for (const z of [-0.19, 0, 0.19]) s.box(a.beamEdge, 0.18, h + 0.015, 0.09, 0, 0, z);
      break;
    case "shield":
      s.box(a.brass, w, h, d);
      s.box(a.weight, w - 0.16, h - 0.16, d + 0.025);
      s.add(new T.OctahedronGeometry(0.38).scale(1, 1, 0.52), a.brass, 0, 0, 0.19);
      break;
    case "pan":
      rod(a.beamEdge, 0.088, 0.088, 1.08, -0.32);
      s.add(new T.CylinderGeometry(0.4, 0.34, 0.21, 18), a.doorTrim, 0, 0, 0.44);
      s.add(new T.CylinderGeometry(0.35, 0.35, 0.015, 18), a.metal, 0, 0.105, 0.44);
      break;
    default:
      rod(kind === "pipe" ? a.metal : kind === "bat" ? a.brass : a.beam, w * 0.52, 0.082, d, 0);
      rod(a.beamEdge, 0.106, 0.106, 0.48, items[kind].handle);
      rod(kind === "bat" ? a.door : a.brass, w * 0.58, w * 0.58, 0.11, d / 2 - 0.15);
      if (kind === "hammer") {
        s.box(a.doorTrim, 1.24, 0.72, 0.68, 0, 0, 0.88);
        for (const side of [-1, 1]) s.box(a.brass, 0.14, 0.75, 0.71, side * 0.44, 0, 0.88);
      }
  }
  return s.mesh();
}
