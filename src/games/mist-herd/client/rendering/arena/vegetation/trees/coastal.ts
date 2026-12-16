import { shapes } from "../../../shapes";
export function palm(k: number, far: boolean) {
  const b = shapes(true),
    h = 4.65 + k * 0.54;
  b.rod(0x8d583a, [0, -0.2, 0], [0.05, h, 0], 0.54, 0.21);
  for (let j = 0; j < 9; j++) {
    const a = j * 2.4,
      c = Math.cos(a),
      s = Math.sin(a),
      color = [0x17836a, 0x80bd45, 0x41a450][j % 3];
    const r = 1.4 + 0.18 * (j % 3),
      y = h + 0.62 + 0.21 * (j % 4);
    b.rod(color, [0, h, 0], [c * r, y, s * r], 0.13, 0.39);
    b.rod(
      color,
      [c * r, y, s * r],
      [c * r * 1.88, y - 1.57, s * r * 1.88],
      0.39,
      0.015,
    );
    if (!far && j < 4)
      b.lobe(0x784124, c * 0.33, h - 0.22, s * 0.33, 0.44, 0.52, 0.46, j, true);
  }
  const mesh = b.mesh();
  mesh.material.userData.leaves = true;
  return mesh;
}
export function cactus(k: number) {
  const b = shapes(true),
    h = 3.25 + 0.55 * k;
  b.rod(0x398668, [0, -0.2, 0], [0, h, 0], 0.55, 0.42);
  b.lobe(0x62a063, 0, h, 0, 0.87, 0.81, 0.87, k, true);
  for (const side of [-1, 1]) {
    const y = h * (side < 0 ? 0.38 : 0.56),
      x = side * 0.96;
    b.rod(0x347963, [0, y, 0], [x, y + 0.28, 0], 0.3);
    b.rod(0x579659, [x, y + 0.28, 0], [x, y + 1.13, 0], 0.3, 0.24);
    b.lobe(0xf35a46, x, y + 1.2, 0, 0.46, 0.32, 0.45, k, true);
  }
  return b.mesh();
}
