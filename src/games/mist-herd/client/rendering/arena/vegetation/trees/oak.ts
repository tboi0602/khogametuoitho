import { shapes } from "../../../shapes";
import type { MapId } from "../../../../../logic/maps";
export function oak(map: MapId, k: number, far: boolean, birch: boolean) {
  const b = shapes(),
    h = 5.3 + k * 0.43;
  const palette =
    map === "bloom"
      ? [0xb54365, 0xf27b97, 0xffb1b2]
      : map === "glow"
        ? [0x183e68, 0x34759c, 0x5eead9]
        : [
            [0x245736, 0x469337, 0x9aca42],
            [0x194e3a, 0x3d893e, 0x88bb36],
            [0x435f21, 0x91ad25, 0xf1bd39],
          ][k];
  const bark = birch ? 0xece5d7 : map === "glow" ? 0x654652 : 0x824627;
  b.rod(bark, [0, -0.14, 0], [0.1, h, 0], birch ? 0.53 : 0.65, 0.283);
  if (!far) {
    if (birch)
      for (let j = 0; j < 9; j++)
        b.rod(
          0x493b3d,
          [0.007 * j, 0.34 + j * 0.46, 0],
          [0.012 * j, 0.4 + j * 0.46, 0],
          0.54 - 0.019 * j,
          0.53 - 0.019 * j,
        );
    for (let j = 0; j < 6; j++) {
      const a = j * 2.4 + k,
        x = Math.cos(a),
        z = Math.sin(a);
      b.rod(
        bark,
        [x * 0.94, -0.06, z * 0.94],
        [x * 0.32, 1.45, z * 0.32],
        0.19,
        0.23,
      );
      b.rod(
        bark,
        [0, h - 2.41 + 0.16 * j, 0],
        [1.76 * x, h + 0.36, 1.76 * z],
        0.23,
        0.09,
      );
    }
  }
  const count = far ? 4 : 9;
  for (let j = 0; j < count; j++) {
    const a = j * 2.4 + k,
      d = far ? 1.42 : 1.97 - 0.25 * (j % 3);
    b.lobe(
      palette[j % 2],
      Math.cos(a) * d,
      h + 0.41 * (j % 3),
      Math.sin(a) * d,
      far ? 4.79 : 3.85,
      far ? 3.8 : 3.07,
      far ? 4.56 : 3.44,
      j + k,
      far,
    );
  }
  b.lobe(palette[2], 0.25, h + 1.62, -0.2, 5.1, 3.48, 4.9, k, far);
  const mesh = b.mesh();
  mesh.material.userData.leaves = true;
  return mesh;
}
