import * as T from "three";
import { shapes } from "../../shapes";
import type { MapId } from "../../../../logic/maps";
export function rock(map: MapId, variant: number, far: boolean) {
  const b = shapes(),
    slate = map === "glow" ? 0x596580 : map === "snow" ? 0x788395 : 0x948d82;
  if (map === "canyon") {
    for (let i = 0; i < 5; i++) {
      const y = 0.414 * i,
        r = 1.08 - 0.055 * i;
      b.rod(
        [0x893e2c, 0xc45631, 0xe78146, 0xae4731, 0xffaa60][i],
        [0, y - 0.22, 0],
        [0, y + 0.22, 0],
        r,
        r - 0.07,
      );
    }
    return b.mesh();
  }
  if (map === "snow" && variant === 1) {
    for (const j of [-1, 0, 1]) {
      const x = j * 0.56;
      b.rod(
        j ? 0x69b5db : 0x84daff,
        [x, -0.18, 0],
        [x * 1.17, j ? 1.06 : 1.63, 0.08 * j],
        0.47,
        0.29,
      );
      b.cone(0xd3f9ff, x * 1.17, j ? 1.24 : 1.81, 0.08 * j, 0.3, 0.38);
    }
    return b.mesh();
  }
  b.lobe(slate, 0, 0.74, 0, 2.12, 2.37, 2.07, variant, far);
  if (!far) b.lobe(0x787570, -0.62, 0.31, 0.37, 1.1, 1.39, 1.13, variant + 4);
  const mesh = b.mesh(),
    g = mesh.geometry,
    c = g.getAttribute("color"),
    n = g.getAttribute("normal"),
    p = g.getAttribute("position");
  const temp = new T.Color(),
    moss = new T.Color(
      map === "cove"
        ? 0xffe6ae
        : map === "snow"
          ? 0xf5fcff
          : map === "glow"
            ? 0x4ab4ac
            : 0x84964b,
    );
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    temp
      .fromBufferAttribute(c, i)
      .multiplyScalar(
        0.68 + 0.28 * y + 0.045 * Math.sin(y * 18 + p.getX(i) * 2),
      );
    if (n.getY(i) > 0.46 && y > 1.19 + 0.17 * Math.sin(p.getZ(i) * 6))
      temp.lerp(moss, 0.83);
    c.setXYZ(i, temp.r, temp.g, temp.b);
  }
  return mesh;
}
