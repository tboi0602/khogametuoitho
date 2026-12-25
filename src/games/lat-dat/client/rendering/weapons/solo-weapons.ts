import { arsenal } from "./arsenal";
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
  if (arsenal(s, kind, d, rod) || playful(s, kind, d)) return s.mesh();
  switch (kind) {
    case "pebble":
    case "boulder":
      s.add(new T.DodecahedronGeometry(w / 2, 1), kind === "pebble" ? a.metal : c.iron);
      s.box(a.brass, w * 0.81, 0.055, w * 0.81);
      break;
    case "crate":
      s.box(a.crate, w, h, d);
      for (const x of [-0.3, 0.3])
        for (const y of [-0.3, 0.3]) {
          s.box(a.crateTrim, 0.1, 0.1, d + 0.04, x, y);
          s.box(a.crateTrim, w + 0.04, 0.1, 0.1, 0, x, y);
          s.box(a.crateTrim, 0.1, h + 0.04, 0.1, x, 0, y);
        }
      break;
    case "brick":
      s.box(a.door, w, h, d);
      for (const z of [-0.13, 0, 0.13]) s.box(a.beamEdge, 0.12, h + 0.01, 0.06, 0, 0, z);
      break;
    case "shield":
      s.box(a.brass, w, h, d);
      s.box(a.weight, w - 0.12, h - 0.12, d + 0.02);
      s.add(new T.OctahedronGeometry(0.27).scale(1, 1, 0.52), a.brass, 0, 0, 0.14);
      break;
    case "pan":
      rod(a.beamEdge, 0.06, 0.06, 0.72, -0.2);
      s.add(new T.CylinderGeometry(0.27, 0.23, 0.14, 18), a.doorTrim, 0, 0, 0.28);
      s.add(new T.CylinderGeometry(0.24, 0.24, 0.01, 18), a.metal, 0, 0.07, 0.28);
      break;
    default:
      rod(kind === "pipe" ? a.metal : kind === "bat" ? a.brass : a.beam, w * 0.54, 0.055, d, 0);
      rod(a.beamEdge, 0.074, 0.074, 0.34, items[kind].handle);
      rod(kind === "bat" ? a.door : a.brass, w * 0.6, w * 0.6, 0.08, d / 2 - 0.11);
      if (kind === "hammer") {
        s.box(a.doorTrim, 0.88, 0.5, 0.48, 0, 0, 0.59);
        for (const side of [-1, 1]) s.box(a.brass, 0.1, 0.52, 0.5, side * 0.31, 0, 0.59);
      }
  }
  return s.mesh();
}
