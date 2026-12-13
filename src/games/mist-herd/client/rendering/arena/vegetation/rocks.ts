import * as T from "three";
import { shapes } from "../../shapes";
import type { MapId } from "../../../../logic/maps";
export function rock(map: MapId, variant: number, far: boolean) {
  const b = shapes(),
    slate = map === "glow" ? 0x596580 : map === "snow" ? 0x788395 : 0x948d82;
  b.lobe(slate, 0, 0.74, 0, 2.12, 2.37, 2.07, variant, far);
  if (!far) b.lobe(0x787570, -0.62, 0.31, 0.37, 1.1, 1.39, 1.13, variant + 4);
  const mesh = b.mesh(),
    g = mesh.geometry,
    c = g.getAttribute("color"),
    n = g.getAttribute("normal"),
    p = g.getAttribute("position");
  const temp = new T.Color(),
    moss = new T.Color(
      map === "snow" ? 0xf5fcff : map === "glow" ? 0x4ab4ac : 0x84964b,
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
