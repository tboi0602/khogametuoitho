import * as T from "three";
import { ConvexGeometry } from "three/addons/geometries/ConvexGeometry.js";
import { crystalVertices } from "../../../../logic/solo/maps/bomb-tag";
import { mineCart, supplyCrate } from "./quarry-equipment";
import { sandstone } from "./quarry-ridges";
import { rockVertices } from "../../../../logic/solo/maps/roof";
import type { Piece } from "../../../../logic/solo/maps/arena";
import type { Shapes } from "../../solid-shapes";

const brass = "#ffb439",
  iron = "#375366",
  wood = "#945830";
const gems = [
  ["#0eabc7", "#affff6"],
  ["#9551d8", "#ffbfff"],
  ["#00bb8a", "#b4ffbd"],
  ["#ff7443", "#fff797"],
];

function rim(s: Shapes, { at: [x, , z], size: [width, h], yaw }: Piece) {
  const layers = ["#c48054", "#da9364", "#ecad75", "#f8c88a", "#ce8058", "#eda773"];
  let y = 0;
  for (let i = 0; i < layers.length; i++) {
    const count = Math.ceil(width / (i % 2 ? 4.6 : 3.7));
    const step = width / count,
      height = (h - 0.28) * [0.18, 0.24, 0.12, 0.09, 0.16, 0.21][i];
    for (let j = 0; j < count; j++) {
      const u = (j + 0.5) * step - width / 2;
      const depth = 2.8 - ((i * 5 + j * 3) % 7) * 0.023;
      s.box(layers[i], step - 0.018, height, depth, x + (yaw ? 0 : u), y + height / 2, z + (yaw ? u : 0), yaw);
    }
    y += height;
  }
  s.box("#9bc44d", width, 0.28, 2.8, x, h - 0.14, z, yaw);
  // Inset supports follow the inside face of the retaining walls.
  const count = Math.ceil(width / 7.3);
  for (let i = 0; i < count; i++) {
    const u = width * ((i + 0.5) / count - 0.5);
    const px = yaw ? x - Math.sign(x) * 1.31 : x + u;
    const pz = yaw ? z + u : z - Math.sign(z) * 1.31;
    s.box(wood, 0.46, h - 0.3, 0.22, px, (h - 0.3) / 2, pz, yaw);
    for (const v of [0.45, h - 0.86]) s.box(iron, 0.53, 0.26, 0.26, px, v, pz, yaw);
    // Veins of greenery spilling over the rim break up the courses of stone.
    for (let k = 0; k < 7; k++) {
      const offset = (k - 3) * 0.44 + Math.sin(i * 4) * 1.35;
      const length = 0.32 + 0.47 * (0.5 + 0.5 * Math.sin(i * 4 + k * 1.2)) ** 2;
      s.add(
        new T.IcosahedronGeometry(1, 0).scale(0.53, length, 0.28),
        ["#648f43", "#82b940", "#afca4f"][(k + i) % 3],
        px + (yaw ? 0 : offset),
        h - 0.07,
        pz + (yaw ? offset : 0),
        yaw,
      );
    }
  }
}

export function quarryPiece(s: Shapes, p: Piece) {
  const {
    at: [x, y, z],
    size: [w, h, d],
    yaw,
  } = p;
  switch (p.kind) {
    case "plaza":
      s.box("#f6d095", w, h, d, x, y, z);
      break;
    case "stone":
      rim(s, p);
      break;
    case "cart":
      mineCart(s, p);
      break;
    case "sandstone":
      sandstone(s, p);
      break;
    case "rock":
    case "crystal": {
      const gem = p.kind === "crystal";
      const colors = gem ? gems[(x < 0 ? 2 : 0) + (z < 0 ? 1 : 0)] : ["#604664", "#b49184"];
      const points = (gem ? crystalVertices : rockVertices)(p.size);
      s.add(
        new ConvexGeometry(points.map((v) => new T.Vector3(...v))),
        (ly) => (ly > h * 0.36 ? (gem ? "#fffde8" : "#dfb790") : ly > 0 ? colors[1] : colors[0]),
        x,
        y,
        z,
        yaw,
      );
      break;
    }
    case "cargo":
      supplyCrate(s, p);
      break;
    case "pillar":
      s.box(wood, w, h, d, x, y, z);
      for (const k of [-1, 1]) {
        s.box(iron, w + 0.04, 0.18, d + 0.04, x, y + k * h * 0.37, z);
        s.box("#bd7d49", 0.07, h * 0.61, d + 0.018, x + k * w * 0.27, y, z);
        for (const sign of [-1, 1])
          s.add(
            new T.CylinderGeometry(0.05, 0.05, 0.038, 6).rotateZ(Math.PI / 2),
            brass,
            x + sign * (w / 2 + 0.027),
            y + k * h * 0.37,
            z,
          );
      }
      s.box("#566075", w + 0.08, 0.15, d + 0.08, x, 0.075, z);
      break;
    case "step":
      s.box(wood, w - 0.11, h - 0.1, d, x, y - 0.05, z, yaw);
      s.box("#eda963", w, 0.11, d - 0.019, x, y + h / 2 - 0.055, z, yaw);
      for (const side of [-1, 1]) {
        s.add(
          new T.BoxGeometry(0.09, 0.24, d + 0.11).rotateX(-0.45),
          iron,
          x + side * (w / 2 - 0.048),
          y - 0.076,
          z,
          yaw,
        );
        s.box(brass, 0.22, 0.018, d - 0.045, x + side * (w / 2 - 0.24), y + h / 2, z);
        s.add(new T.CylinderGeometry(0.044, 0.044, 0.028, 7), iron, x + side * (w / 2 - 0.24), y + h / 2 + 0.002, z);
      }
      break;
    case "timber": {
      for (const side of [-1, 1]) {
        s.box(iron, 0.16, 0.22, d, x + side * (w / 2 - 0.08), y - 0.09, z);
        for (const end of [-1, 1])
          s.box(brass, 0.19, 0.25, 0.32, x + side * (w / 2 - 0.08), y - 0.08, z + end * (d / 2 - 0.38));
      }
      s.box(wood, w - 0.06, h - 0.14, d, x, y - 0.07, z);
      const count = Math.round(d / 0.44);
      for (let i = 0; i < count; i++) {
        const pos = z + d * ((i + 0.5) / count - 0.5);
        s.box(["#efb06e", "#dea061", "#e8a363"][i % 3], w, 0.15, d / count - 0.017, x, y + h / 2 - 0.075, pos);
        for (const side of [-1, 1]) {
          s.box("#ffda6e", 0.25, 0.018, d / count - 0.017, x + side * (w / 2 - 0.2), y + h / 2, pos);
          s.add(new T.CylinderGeometry(0.047, 0.047, 0.023, 7), iron, x + side * (w / 2 - 0.42), y + h / 2, pos);
        }
      }
      break;
    }
  }
}
