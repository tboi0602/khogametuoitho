import * as T from "three";
import { shapes } from "../shapes";
import type { MapId } from "../../../logic/maps";

type Parts = ReturnType<typeof shapes>;
const bark = 0x54302b,
  cedar = 0x955533,
  honey = 0xce864a,
  bronze = 0xe1a152,
  iron = 0x374045;

// Clip the four corners and bevel the front edges of exposed timber.
function plank(
  b: Parts,
  color: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  roll = 0,
) {
  const r = Math.min(0.047, w * 0.16, h * 0.16, d * 0.24);
  const shape = new T.Shape();
  const a = w / 2 - r,
    bh = h / 2 - r;
  shape.moveTo(-a, -bh);
  shape.lineTo(a, -bh);
  shape.lineTo(a, bh);
  shape.lineTo(-a, bh);
  shape.closePath();
  const g = new T.ExtrudeGeometry(shape, {
    depth: d - 2 * r,
    bevelSegments: 1,
    bevelSize: r,
    bevelThickness: r,
  });
  g.translate(0, 0, r - d / 2)
    .rotateZ(roll)
    .translate(x, y, z);
  g.deleteAttribute("uv");
  const c = new T.Color(color),
    rgb = [];
  for (let i = 0; i < g.attributes.position.count; i++) {
    const shade = 0.89 + 0.11 * g.attributes.normal.getY(i);
    rgb.push(c.r * shade, c.g * shade, c.b * shade);
  }
  g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  b.coloredPart(g);
}

function roof(b: Parts, glow: Parts, map: MapId) {
  const palette =
    map === "snow"
      ? [0xd9eaf4, 0xeefaff, 0xc2dce9]
      : map === "bloom"
        ? [0x653949, 0x814653, 0x724459]
        : map === "mangrove"
          ? [0x2d5948, 0x3d6e56, 0x4c7c5f]
          : [0x235052, 0x346662, 0x3e7269];
  const pitch = 0.54,
    peak = 6.5;
  for (const side of [-1, 1]) {
    const angle = -side * Math.atan(pitch);
    b.box(
      bark,
      side * 2.12,
      peak - 2.12 * pitch,
      0,
      4.92,
      0.24,
      7.56,
      0,
      angle,
    );
    for (let j = 0; j < 9; j++) {
      const x = 0.26 + j * 0.49;
      for (let i = 0; i < 11; i++) {
        const z = (i - 5) * 0.71 + (j % 2 ? 0.12 : -0.12);
        plank(
          b,
          palette[(i * 7 + j * j + 3 + j) % 3],
          side * x,
          peak - pitch * x + 0.19 + 0.016 * Math.sin(i * 31 + j),
          z,
          0.64,
          0.108,
          0.709,
          angle - side * 0.128,
        );
      }
    }
    for (const end of [-1, 1]) {
      if (side === 1)
        for (let j = 0; j < 8; j++) {
          const y = 4.6 + j * 0.235;
          b.box(
            [0xad6437, 0xa95e36, 0xb9703f][j % 3],
            0,
            y,
            3 * end,
            (2 * (peak - y)) / pitch,
            0.234,
            0.24,
          );
        }
      plank(
        b,
        bark,
        side * 2.13,
        peak - 2.13 * pitch + 0.051,
        3.96 * end,
        5.04,
        0.52,
        0.25,
        angle,
      );
      plank(
        b,
        honey,
        side * 2.13,
        peak - 2.13 * pitch + 0.032,
        4.1 * end,
        4.98,
        0.065,
        0.04,
        angle,
      );
    }
    plank(b, bark, side * 4.28, 4.09, 0, 0.24, 0.27, 7.92);
  }
  for (let i = -5; i <= 5; i++)
    b.rod(
      0x244343,
      [0, 6.61, i * 0.71 - 0.35],
      [0, 6.61, i * 0.71 + 0.35],
      0.255,
      0.22,
    );
  for (const s of [-1, 1]) {
    const y = 5.1;
    b.rod(bark, [0, y, s * 3.08], [0, y, s * 3.27], 0.61);
    b.rod(bronze, [0, y, s * 3.27], [0, y, s * 3.3], 0.517);
    glow.rod(0xffca72, [0, y, s * 3.3], [0, y, s * 3.32], 0.45);
    for (const a of [-0.785, 0.785])
      b.box(bark, 0, y, s * 3.36, 0.91, 0.074, 0.068, 0, a);
  }
  for (let i = 0; i < 6; i++)
    for (const s of [-1, 1]) {
      plank(
        b,
        [0x80605a, 0x9b7160, 0x71545a][(i + s + 3) % 3],
        2.15 + s * 0.214,
        5.24 + i * 0.28,
        -1.61,
        0.424,
        0.283,
        0.84,
      );
    }
  plank(b, bark, 2.15, 6.9, -1.61, 1.09, 0.22, 1.09);
}

export function exterior(b: Parts, glow: Parts, map: MapId) {
  roof(b, glow, map);
  for (const s of [-1, 1]) {
    const x = s * 2.39;
    for (const z of [-3, 3]) {
      for (let i = 0; i < 4; i++)
        plank(
          b,
          [0x856358, 0x76605b, 0xa07b63][(i + 1) % 3],
          s * (1.52 + i * 0.64),
          0.21,
          z > 0 ? z - 0.29 : z,
          0.655,
          0.51,
          0.47,
          0.024 * Math.sin(i),
        );
      plank(b, bark, s * 3.56, 2.17, z > 0 ? z - 0.2 : z, 0.42, 4.48, 0.54);
      plank(b, cedar, s * 3.56, 3.85, z > 0 ? z - 0.2 : z, 0.52, 0.23, 0.63);
    }
    // Paired side windows break up the long wall under the eaves.
    for (const z of [-1.34, 1.34]) {
      b.box(bark, s * 3.76, 1.94, z, 0.16, 1.61, 1.47);
      glow.box(0xffd498, s * 3.86, 1.94, z, 0.066, 1.32, 1.19);
      b.box(bark, s * 3.91, 1.94, z, 0.08, 1.36, 0.088);
      b.box(bark, s * 3.91, 1.94, z, 0.08, 0.087, 1.22);
      for (const y of [1.12, 2.79])
        plank(b, cedar, s * 3.84, y, z, 0.37, 0.17, 1.71);
    }
    for (let j = -3; j <= 3; j++)
      b.rod(bark, [s * 3.72, 3.69, j], [s * 4.19, 4.03, j], 0.102);
    for (let i = 0; i < 9; i++)
      plank(b, 0x806863, 3.61 * s, 0.19, (i - 4) * 0.665, 0.41, 0.48, 0.66);
    // Keep the trims shallow over the arc of the open door.
    plank(b, bark, x, 1.85, 2.85, 1.46, 1.61, 0.18);
    glow.box(0xffd894, x, 1.85, 2.953, 1.18, 1.32, 0.056);
    for (const a of [-1, 1]) {
      plank(b, cedar, x, 1.85 + a * 0.81, 2.95, 1.69, 0.15, 0.27);
      plank(b, 0x2e6258, x + a * 0.835, 1.85, 2.89, 0.218, 1.42, 0.13);
      for (const dy of [-0.49, 0.49])
        b.box(iron, x + a * 0.835, 1.85 + dy, 2.965, 0.227, 0.081, 0.04);
    }
    b.box(bark, x, 1.85, 3.01, 0.08, 1.47, 0.09);
    b.box(bark, x, 1.85, 3.01, 1.29, 0.085, 0.09);
    plank(b, bark, s * 1.34, 1.6, 2.84, 0.27, 3.23, 0.29);
    plank(b, bark, s * 3.88, 1.92, 3.56, 0.28, 3.91, 0.29);
    plank(b, 0x826454, s * 3.88, 0.29, 3.56, 0.41, 0.67, 0.52);
    plank(b, cedar, s * 3.48, 3.47, 3.56, 1.16, 0.18, 0.19, 0.78 * s);
    const lx = s * 1.48;
    b.rod(iron, [lx, 3.81, 3.57], [lx, 3.41, 3.57], 0.035);
    glow.rod(0xffde81, [lx, 3.08, 3.57], [lx, 3.42, 3.57], 0.127, 0.155);
    for (const y of [3.07, 3.45])
      b.rod(iron, [lx, y - 0.05, 3.57], [lx, y + 0.05, 3.57], 0.204, 0.137);
    for (const dx of [-0.119, 0.119])
      b.rod(bronze, [lx + dx, 3.09, 3.65], [lx + dx, 3.42, 3.65], 0.018);
  }
  plank(b, bark, 0, 3.94, 3.46, 7.81, 0.31, 0.97);
  plank(b, cedar, 0, 3.31, 3.22, 2.92, 0.33, 0.38);
  // Brass compass rose set into the lintel.
  b.rod(bark, [0, 3.41, 3.35], [0, 3.41, 3.56], 0.274);
  for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    b.rod(
      bronze,
      [0, 3.41, 3.575],
      [0.216 * Math.cos(a), 3.41 + 0.216 * Math.sin(a), 3.575],
      0.061,
      0.008,
    );
  }
  b.gem(0x44ae8b, 0, 3.41, 3.62, 0.145, 0.145, 0.07);
  plank(b, honey, 0, 3.51, 3.23, 3.21, 0.11, 0.44);
  for (let i = -2; i <= 2; i++)
    plank(b, 0x997362, i * 0.56, 0.007, 3.32, 0.56, 0.123, 0.78);
}

export function frontDoor() {
  const door = shapes(true);
  for (let i = 0; i < 8; i++)
    plank(
      door,
      [0x81462c, 0x995833, 0x8f502e][i % 3],
      0.15 + i * 0.3,
      1.54,
      0,
      0.3,
      3.08,
      0.175,
    );
  for (const side of [-1, 1]) {
    for (const y of [0.41, 2.67]) {
      plank(door, bark, 1.2, y, side * 0.103, 2.35, 0.21, 0.11);
      for (const x of [0.18, 0.51, 1.9, 2.22])
        door.gem(bronze, x, y, side * 0.169, 0.072, 0.072, 0.052);
    }
    plank(door, cedar, 1.18, 1.54, side * 0.105, 2.73, 0.18, 0.09, 0.806);
    plank(door, iron, 2.09, 1.33, side * 0.113, 0.22, 0.46, 0.078);
    door.gem(bronze, 2.09, 1.33, side * 0.181, 0.183, 0.183, 0.131);
  }
  return door.mesh();
}
