import * as T from "three";
import { shapes } from "../../../shapes";
import { surface } from "../../surface";

export function pine(k: number, far: boolean) {
  const b = shapes(true),
    g = surface(),
    height = 8.45 + 0.54 * k;
  b.rod(0x70402e, [0, -0.35, 0], [0, height - 0.64, 0], 0.49, 0.065);
  const tiers = far ? 6 : 8;
  for (let j = 0; j < tiers; j++) {
    const t = j / (tiers - 1),
      y = 2.44 + t * (height - 2.9);
    const radius = 2.46 * (1 - t) ** 0.73 + 0.28;
    const count = (far ? 6 : 9) - Math.floor(3 * t);
    for (let i = 0; i < count; i++) {
      const a = (i * 2 * Math.PI) / count + j * 2.4,
        c = Math.cos(a),
        s = Math.sin(a);
      const seed = i * 17 + j * 9 + k,
        length = radius * (0.91 + 0.12 * Math.sin(seed));
      const width = (length * 3.7) / count;
      const drop = 0.84 + 0.2 * Math.sin(seed * 5) - 0.45 * t;
      const point = (r: number, w: number, dy: number) =>
        new T.Vector3(
          c * length * r - s * width * w,
          y - r * drop + dy,
          s * length * r + c * width * w,
        );
      const dark = new T.Color(0x103e3b),
        green = new T.Color(i % 2 ? 0x1b6553 : 0x26775e);
      const snow = new T.Color(0xf1faff),
        shade = new T.Color(0xa8cdda);
      const crown = point(0.02, 0, 0.98),
        mid = point(0.58, 0, 0.43),
        tip = point(1, 0, 0.03);
      for (const side of [-1, 1]) {
        const start = point(0.1, side * 0.36, 0.46);
        const wing = point(0.6, side, 0.1);
        const lip = point(0.91, side * 0.44, 0.035);
        const edge = point(0.63, side * 1.04, -0.11);
        const end = point(1.06, side * 0.13, -0.18);
        const under = point(0.06, 0, -0.32);
        g.face(crown, mid, wing, snow, snow, shade);
        g.face(crown, wing, start, snow, shade, shade);
        g.face(mid, wing, lip, snow, shade, shade);
        g.face(mid, lip, tip, snow, shade, snow);
        g.face(start, wing, edge, green);
        g.face(wing, lip, edge, shade, shade, green);
        g.face(lip, tip, end, green);
        g.face(lip, end, edge, green);
        g.face(under, edge, end, dark, green, dark);
        g.face(under, start, edge, dark);
        g.face(under, end, point(1.09, 0, -0.23), dark);
        if (!far)
          for (const r of [0.36, 0.56, 0.74]) {
            const w = Math.sin(Math.PI * r) * side;
            const tuft = point(r + 0.23, w * 1.18, -0.39);
            g.face(
              point(r, w * 0.72, 0.035),
              point(r + 0.19, w * 0.62, -0.085),
              tuft,
              green,
              green,
              dark,
            );
            g.face(
              point(r, 0.23 * w, -0.19),
              point(r, w * 0.72, 0.035),
              tuft,
              dark,
              green,
              dark,
            );
          }
      }
    }
  }
  b.coloredPart(g.geometry());
  const m = b.mesh();
  m.material.side = T.DoubleSide;
  m.material.userData.leaves = true;
  return m;
}
