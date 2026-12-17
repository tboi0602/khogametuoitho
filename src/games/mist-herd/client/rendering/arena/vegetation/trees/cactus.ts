import * as T from "three";
import { shapes } from "../../../shapes";
import { surface } from "../../surface";

export function cactus(k: number, far: boolean) {
  const b = shapes(true),
    g = surface(),
    h = 3.34 + 0.44 * k;
  // Each section follows the elbow so fluting continues around the bend.
  function stem(path: [number, number, number, number][], side: number) {
    let last: T.Vector3[] = [];
    for (const [x, y, r, angle] of path) {
      const ring = Array.from({ length: far ? 8 : 24 }, (_, i) => {
        const a = (i * 2 * Math.PI) / (far ? 8 : 24),
          rr = r * (far || i % 2 ? 1 : 0.85);
        return new T.Vector3(
          side * x + rr * Math.cos(a) * Math.cos(angle),
          y - side * rr * Math.cos(a) * Math.sin(angle),
          rr * Math.sin(a),
        );
      });
      if (last.length)
        g.band(
          last,
          ring,
          new T.Color(0x327457),
          new T.Color(r < 0.13 ? 0x91ba51 : 0x559953),
        );
      last = ring;
    }
  }
  stem(
    [
      [0, -0.34, 0.52, 0],
      [0, h * 0.54, 0.45, 0],
      [0, h - 0.34, 0.41, 0],
      [0, h - 0.13, 0.33, 0],
      [0, h, 0.19, 0],
      [0, h + 0.05, 0.003, 0],
    ],
    1,
  );
  for (const side of [-1, 1]) {
    const y = h * (side < 0 ? 0.35 : 0.49),
      x = 0.92 + 0.08 * k,
      top = y + 1.27 + 0.22 * Math.sin(k * 4 + side);
    stem(
      [
        [0.2, y, 0.26, 1.57],
        [x - 0.41, y, 0.285, 1.57],
        [x - 0.17, y + 0.09, 0.28, 0.87],
        [x - 0.04, y + 0.26, 0.27, 0.37],
        [x, y + 0.52, 0.27, 0],
        [x, top - 0.15, 0.24, 0],
        [x, top, 0.16, 0],
        [x, top + 0.05, 0.002, 0],
      ],
      side,
    );
    if (!far) {
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4;
        const root = new T.Vector3(x * side, top + 0.018, 0);
        const petal = (w: number) =>
          new T.Vector3(
            x * side + 0.18 * Math.cos(a + w),
            top + 0.18,
            0.18 * Math.sin(a + w),
          );
        g.face(
          root,
          petal(-0.52),
          petal(0.52),
          new T.Color(0xe52936),
          new T.Color(0xff8257),
          new T.Color(0xff6047),
        );
      }
      b.rod(
        0xffbb32,
        [side * x, top, 0],
        [side * x, top + 0.17, 0],
        0.05,
        0.07,
      );
    }
  }
  b.coloredPart(g.geometry());
  const m = b.mesh();
  m.material.side = T.DoubleSide;
  return m;
}
