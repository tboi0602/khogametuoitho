import * as T from "three";
import type { ArenaId } from "../../../../logic/mode";
import type { Piece } from "../../../../logic/solo/maps/arena";
import type { Shapes } from "../../solid-shapes";

// A different silhouette and set of materials at each landmark.
const finish = {
  "sky-ruins": { frame: "#e6d2ac", trim: "#996138", floor: "#696771", inset: "#825048" },
  "floating-construction": { frame: "#435d70", trim: "#dab270", floor: "#637886", inset: "#344e62" },
  "sky-archipelago": { frame: "#ae7446", trim: "#ffda89", floor: "#a0764f", inset: "#226c74" },
};

export function storeFloor(s: Shapes, id: ArenaId) {
  const c = finish[id];
  s.box(c.floor, 15.5, 0.044, 15.5, 0, 0.012);
  for (const side of [-1, 1]) {
    s.box(c.trim, 15.1, 0.024, 0.115, 0, 0.04, side * 7.55);
    s.box(c.trim, 0.115, 0.024, 15, side * 7.55, 0.04, 0);
  }
  s.add(new T.RingGeometry(1.2, 1.33, 8).rotateX(-Math.PI / 2), c.trim, 0, 0.052);
  s.box(c.trim, 0.78, 0.02, 0.78, 0, 0.045, 0, Math.PI / 4);
}

export function storePiece(s: Shapes, p: Piece, id: ArenaId) {
  const { frame, trim, inset } = finish[id];
  const [x, y, z] = p.at,
    [w, h, d] = p.size;
  if (p.kind === "storePost") {
    if (id === "sky-ruins") s.add(new T.CylinderGeometry(0.27, 0.36, h, 10), frame, x, y, z);
    else s.box(frame, w, h, d, x, y, z);
    for (const height of [0.26, 3.82]) s.box(trim, 0.73, 0.28, 0.73, x, height, z);
    if (id === "sky-archipelago") {
      s.add(new T.ConeGeometry(1.1, 1.3, 6), inset, x, 4.98, z);
    } else if (id === "sky-ruins") {
      s.add(new T.OctahedronGeometry(0.56).scale(0.7, 1.45, 0.7), trim, x, 5, z);
    } else {
      s.box("#ffe3b0", 0.35, 0.46, 0.35, x, 4.7, z);
      s.box(inset, 0.5, 0.08, 0.5, x, 4.96, z);
    }
    return;
  }
  s.box(frame, w, h, d, x, y, z, p.yaw);
  s.box(trim, w + 0.16, 0.11, d + 0.17, x, y + 0.29, z, p.yaw);
  s.box(inset, 3.7, 1.05, d + 0.15, x, y, z, p.yaw);
  // A crossed pair of blades is visible on both sides of each entrance.
  const along = Math.cos(p.yaw),
    across = Math.sin(p.yaw);
  for (const side of [-1, 1]) {
    const px = x + side * across * 0.77,
      pz = z + side * along * 0.77;
    for (const direction of [-1, 1]) {
      s.add(new T.BoxGeometry(0.13, 1.06, 0.055).rotateZ(direction * 0.78), "#fff1c0", px, y, pz, p.yaw);
      s.box(trim, 0.34, 0.1, 0.085, px + direction * along * 0.21, y - 0.23, pz - direction * across * 0.21, p.yaw);
      s.box(trim, 0.36, 0.1, 0.045, px + direction * along * 1.12, y, pz - direction * across * 1.12, p.yaw);
    }
  }
}
