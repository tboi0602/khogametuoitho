import * as T from "three";
import type { Machine, Wing } from "../../../logic/levels/cloud-isle";
import { plain, merged } from "../assets/kit";
import type { Kit } from "./props";

const ivory = "#fff5dc",
  gold = "#ffbf3e",
  oak = "#865039",
  sea = "#318484",
  red = "#d9533e";
function batch(kit: Kit) {
  const parts: T.BufferGeometry[] = [];
  function add(g: T.BufferGeometry, color: string, x = 0, y = 0, z = 0, angle = 0) {
    parts.push(plain(g, color).rotateZ(angle).translate(x, y, z));
    g.dispose();
  }
  const box = (w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0, angle = 0) =>
    add(new T.BoxGeometry(w, h, d), color, x, y, z, angle);
  return {
    add,
    box,
    finish() {
      return new T.Group().add(
        kit.mesh(merged(parts), kit.material({ vertexColors: true, roughness: 0.78, side: T.DoubleSide })),
      );
    },
  };
}
export function flyingGear(kit: Kit, type: Wing) {
  const { box, add, finish } = batch(kit);
  box(1.56, 0.14, 0.14, gold);
  const color = type === "kite" ? red : type === "parasol" ? "#9350af" : sea;
  for (const side of [-1, 1]) {
    box(0.11, 0.17, 0.17, oak, side * 0.71);
    box(0.042, 1.4, 0.042, oak, side * 0.72, 0.69, 0);
  }
  if (type === "parasol") {
    for (let i = 0; i < 12; i++)
      add(
        new T.SphereGeometry(1.14, 3, 5, (i * Math.PI) / 6, Math.PI / 6, 0, Math.PI / 2).scale(1, 0.37, 0.77),
        i % 2 ? color : ivory,
        0,
        1.29,
      );
    add(new T.SphereGeometry(0.088, 10, 8), gold, 0, 1.75);
  } else {
    const w = type === "glider" ? 1.7 : 1.15;
    for (const side of [-1, 1]) {
      const g = new T.BufferGeometry();
      const v = [
        0,
        1.56,
        0.97,
        side * w,
        1.27,
        -0.06,
        0,
        1.4,
        -0.92,
        0,
        1.48,
        -0.45,
        side * w,
        1.27,
        -0.06,
        side * w * 0.9,
        1.3,
        -0.42,
      ];
      g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
      g.computeVertexNormals();
      add(g, side === 1 ? color : ivory);
      box(w, 0.05, 0.06, oak, side * w * 0.5, 1.4, 0, side * -0.17);
      if (type === "kite") {
        box(0.055, 0.07, 1.3, red, side * 0.8, 1.17, -0.85);
        box(0.24, 0.07, 0.14, gold, side * 0.8, 1.16, -1.27);
      }
    }
    box(0.1, 0.08, 1.88, gold, 0, 1.49);
  }
  const group = finish();
  group.userData.sail = true;
  return group;
}

export function machinery(kit: Kit, m: Machine) {
  const { box, add, finish } = batch(kit),
    [w, h, d] = m.size;
  if (m.kind === "sweeper" || m.kind === "ram") {
    const upright = m.kind === "ram";
    const length = upright ? h : w;
    const stripes = upright ? 5 : 13;
    for (let i = 0; i < stripes; i++) {
      const t = ((i + 0.5) / stripes - 0.5) * length;
      const span = length / stripes;
      const pad = new T.CylinderGeometry(0.5, 0.5, span, 12, 1, true);
      if (upright) pad.scale(w, 1, d);
      else pad.rotateZ(Math.PI / 2).scale(1, h, d);
      add(pad, i % 2 ? ivory : "#e24439", upright ? 0 : t, upright ? t : 0);
    }
    for (const side of [-1, 1]) {
      add(
        new T.SphereGeometry(0.5, 12, 8).scale(upright ? w : 0.32, upright ? 0.38 : h, d),
        red,
        upright ? 0 : (side * w) / 2,
        upright ? (side * h) / 2 : 0,
      );
    }
    if (upright) {
      box(0.22, 0.28, 0.12, gold, 0, h / 2 + 0.28);
      add(new T.SphereGeometry(0.18, 10, 6), gold, 0, h / 2 + 0.47);
    } else {
      add(new T.CylinderGeometry(0.44, 0.49, 1.14, 12), oak, 0, -0.1);
      add(new T.CylinderGeometry(0.5, 0.5, 0.18, 12), gold, 0, 0.47);
    }
  } else if (m.kind === "lock") {
    box(w, h, d, "#245267");
    for (let i = -3; i <= 3; i++) {
      box(0.72, h - 0.35, d + 0.08, i % 2 ? "#a34835" : "#c45239", i * 0.82);
    }
    for (const side of [-1, 1]) {
      box(w, 0.21, d + 0.18, gold, 0, side * (h / 2 - 0.13));
      box(2.55, 0.32, d + 0.19, ivory, side * 1.01, 0.35, 0, -side * 0.56);
      box(2.55, 0.32, d + 0.19, ivory, side * 1.01, -0.65, 0, -side * 0.56);
    }
  } else if (m.kind === "wheel") {
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const blade = (y: number, height: number, width: number, color: string) =>
        box(width, height, d + width * 0.19, color, -Math.sin(a) * y, Math.cos(a) * y, 0, a);
      blade(1.2, 1.9, 0.24, oak);
      blade(4.15, 4.16, 0.99, ivory);
      blade(6.55, 0.64, 1.01, red);
      blade(6.94, 0.14, 1.05, gold);
    }
    add(new T.CylinderGeometry(0.58, 0.58, 0.56, 14).rotateX(Math.PI / 2), gold);
  } else if (m.kind === "ring") {
    add(new T.CylinderGeometry(w / 2, w / 2, h, 40), sea);
    for (let i = 0; i < 20; i++)
      add(
        new T.RingGeometry(4.1, 4.98, 3, 1, (i * Math.PI) / 10, Math.PI / 10).rotateX(-Math.PI / 2),
        i % 2 ? ivory : red,
        0,
        h / 2 + 0.01,
      );
    box(0.24, 0.02, 8, gold, 0, h / 2 + 0.02);
  } else {
    box(w, h, d, m.kind === "sink" ? "#8d89a4" : m.kind === "shutter" ? red : sea);
    for (const e of [-1, 1]) {
      box(0.18, h + 0.02, d + 0.04, gold, e * (w / 2 - 0.11));
      box(w + 0.02, 0.09, d + 0.06, ivory, 0, e * (h / 2 - 0.028));
    }
    if (m.kind === "basket") {
      for (const e of [-1, 1]) for (const j of [-1, 1]) box(0.16, 4, 0.16, oak, e * 3.2, 2, j * 3.2);
      for (let i = 0; i < 12; i++)
        add(new T.SphereGeometry(4.4, 4, 14, (i * Math.PI) / 6, Math.PI / 6), i % 2 ? "#e97844" : ivory, 0, 8.3);
      add(new T.CylinderGeometry(1.55, 1.14, 1.6, 16), red, 0, 4.05);
      add(new T.CylinderGeometry(0.95, 1.2, 0.46, 16), gold, 0, 12.68);
    }
  }
  return finish();
}
