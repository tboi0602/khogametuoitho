import * as T from "three";
import type { Costume } from "../../../../logic/look";
import { clayMaterial } from "./material";
import { HEAD_R } from "./proportions";

const navy = "#222644",
  gold = "#ffc94a",
  ivory = "#fff4dc",
  coral = "#fa5849",
  mint = "#53f6d4";

// Dimensions are expressed in head radii. These matte pieces share the same
// side and rim shader so mergeClay can bake them into the hair and nose draw.
export function costumeHat(theme: Costume, shirt: T.Color) {
  const group = new T.Group();
  group.scale.setScalar(HEAD_R);
  const paints = new Map<T.ColorRepresentation, T.Material>();
  function add(geometry: T.BufferGeometry, color: T.ColorRepresentation, x: number, y: number, z: number) {
    if (!paints.has(color)) paints.set(color, clayMaterial({ color }));
    const part = new T.Mesh(geometry, paints.get(color));
    part.position.set(x, y, z);
    group.add(part);
    return part;
  }
  function oval(
    color: T.ColorRepresentation,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tilt = 0,
  ) {
    const piece = add(new T.SphereGeometry(1, 16, 10).scale(w, h, d), color, x, y, z);
    piece.rotation.z = tilt;
    return piece;
  }
  function ring(color: T.ColorRepresentation, y: number, radius: number, thickness: number) {
    const band = add(new T.TorusGeometry(radius, thickness, 8, 28), color, 0, y, 0);
    band.rotation.x = Math.PI / 2;
    return band;
  }
  function star(x: number, y: number, z: number, r: number) {
    const path = new T.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5,
        l = i % 2 ? r * 0.5 : r;
      if (i === 0) path.moveTo(0, r);
      else path.lineTo(Math.sin(a) * l, Math.cos(a) * l);
    }
    path.closePath();
    add(
      new T.ExtrudeGeometry(path, { depth: 0.045, bevelSegments: 1, bevelSize: 0.014, bevelThickness: 0.012 }),
      gold,
      x,
      y,
      z,
    );
  }
  switch (theme) {
    case "captain": {
      // Upswept sides, a gold piped brim and two windblown feathers.
      oval(navy, 0, 0.84, 0, 1.05, 0.6, 0.96);
      for (const side of [-1, 1]) {
        oval(gold, 0.53 * side, 0.8, 0, 0.84, 0.16, 1.13, 0.31 * side);
        oval(navy, 0.53 * side, 0.88, 0, 0.81, 0.16, 1.12, 0.31 * side);
      }
      oval(navy, 0, 0.93, 0.82, 0.76, 0.49, 0.18);
      star(0, 1.02, 1, 0.26);
      oval(coral, -0.96, 1.28, -0.03, 0.16, 0.53, 0.12, 0.6);
      oval(gold, -0.79, 1.32, -0.1, 0.107, 0.4, 0.11, 0.25);
      group.rotation.z = 0.08;
      break;
    }
    case "diver": {
      ring(navy, 0.53, 1.015, 0.115);
      oval(gold, 0, 0.65, 1, 0.28, 0.08, 0.11);
      for (const s of [-1, 1]) {
        oval(navy, 0.4 * s, 0.71, 0.9, 0.434, 0.385, 0.175);
        oval(gold, 0.4 * s, 0.71, 0.97, 0.397, 0.355, 0.15);
        oval("#165784", 0.4 * s, 0.71, 1.04, 0.325, 0.291, 0.122);
        oval("#67deff", 0.4 * s, 0.735, 1.069, 0.289, 0.237, 0.104);
        oval(ivory, 0.4 * s - 0.095, 0.81, 1.163, 0.056, 0.092, 0.015, -0.55);
        oval(gold, 1.03 * s, 0.44, 0, 0.12, 0.218, 0.228);
      }
      break;
    }
    case "chef": {
      add(new T.CylinderGeometry(0.88, 0.94, 0.4, 28), ivory, 0, 0.87, 0);
      ring(coral, 0.735, 0.932, 0.055);
      for (let i = -2; i <= 2; i++) oval("#fffaf2", 0.4 * i, 1.33 - 0.055 * i * i, 0, 0.43, 0.49, 0.81, -i * 0.23);
      // A curled prawn brooch with a forked tail.
      add(new T.TorusGeometry(0.18, 0.089, 8, 20, Math.PI * 1.52), coral, 0, 1.1, 0.91).rotation.z = 0.16;
      oval(coral, 0.18, 1.15, 0.93, 0.114, 0.145, 0.103);
      oval(navy, 0.224, 1.19, 1.02, 0.027, 0.032, 0.016);
      for (const s of [-1, 1]) oval(coral, 0.09, 0.9 + 0.055 * s, 0.97, 0.104, 0.045, 0.043, 0.49 * s);
      break;
    }
    case "moon": {
      add(new T.CylinderGeometry(1.069, 1.143, 0.24, 32), navy, 0, 0.509, 0);
      ring("#9890f7", 0.62, 1.066, 0.035);
      ring(gold, 0.393, 1.125, 0.029);
      oval(navy, 0, 0.59, 1.087, 0.258, 0.252, 0.105);
      oval(gold, 0, 0.59, 1.158, 0.177, 0.176, 0.059);
      oval(navy, 0.067, 0.648, 1.18, 0.143, 0.147, 0.057);
      for (const s of [-1, 1]) oval(shirt, 1.015, 0.52 + 0.17 * s, -0.545, 0.42, 0.105, 0.12, s * 0.52);
      break;
    }
    case "fox": {
      for (const s of [-1, 1]) {
        const ear = new T.ConeGeometry(0.46, 1.14, 16).scale(1, 1, 0.65);
        add(ear, "#ec6425", 0.75 * s, 1.052, 0).rotation.z = -s * 0.36;
        add(new T.ConeGeometry(0.226, 0.569, 16).scale(1, 1, 0.41), "#ffc6a0", 0.732 * s, 1.01, 0.174).rotation.z =
          -s * 0.36;
        add(new T.ConeGeometry(0.126, 0.317, 16).scale(1, 1, 0.68), navy, 0.895 * s, 1.444, 0).rotation.z = -s * 0.36;
        oval(gold, 1.028 * s, 0.455, 0.206, 0.108, 0.14, 0.11);
      }
      break;
    }
    case "lotus": {
      for (const s of [-1, 1]) oval("#2ba58e", 0.62 * s, 0.899, 0, 0.67, 0.141, 0.6, s * 0.33);
      for (let i = 0; i < 7; i++) {
        const a = (i * 2 * Math.PI) / 7;
        oval(
          i % 2 ? "#ff659c" : "#ffa8bb",
          0.39 * Math.cos(a),
          1.17,
          0.39 * Math.sin(a),
          0.226,
          0.156,
          0.453,
        ).rotation.set(-0.48, Math.PI / 2 - a, 0, "YXZ");
      }
      oval(gold, 0, 1.275, 0, 0.304, 0.24, 0.295);
      for (const s of [-1, 1]) oval("#ff91b8", 0.13 * s, 1.28, 0.354, 0.147, 0.34, 0.149, -s * 0.41);
      break;
    }
    case "bunny": {
      for (const s of [-1, 1]) {
        const tilt = s === 1 ? -0.42 : 0.16;
        oval(navy, 0.59 * s, 1.24, -0.115, 0.244, 0.648, 0.21, tilt);
        oval(ivory, 0.59 * s, 1.24, -0.04, 0.22, 0.627, 0.211, tilt);
        oval(shirt, 0.59 * s, 1.24, 0.065, 0.138, 0.495, 0.126, tilt);
        oval(navy, 1.035 * s, 0.02, 0, 0.234, 0.42, 0.404);
        oval(ivory, 1.131 * s, 0.02, 0, 0.225, 0.36, 0.348);
        oval("#205167", 1.227 * s, 0.02, 0, 0.158, 0.269, 0.257);
        oval(mint, 1.318 * s, 0.02, 0, 0.087, 0.17, 0.16);
      }
      break;
    }
    case "school": {
      ring(navy, 0.65, 0.996, 0.125);
      oval("#da3657", -0.09, 0.94, 0, 1.145, 0.38, 1.126);
      oval(navy, -0.17, 1.293, 0, 0.1, 0.084, 0.104);
      star(0.37, 0.922, 1.027, 0.188);
      group.rotation.z = -0.17;
    }
  }
  return group;
}
