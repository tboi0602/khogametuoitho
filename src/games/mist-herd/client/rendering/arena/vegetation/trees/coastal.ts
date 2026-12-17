import * as T from "three";
import { shapes } from "../../../shapes";
import { surface } from "../../surface";
import { coconuts } from "./coconuts";

export function palm(k: number, far: boolean) {
  const b = shapes(true),
    g = surface(),
    h = 4.6 + k * 0.52,
    lean = 0.52 + 0.17 * k;
  const n = far ? 6 : 10,
    rings = far ? 4 : 16;
  const trunk = (t: number, r: number) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i * 2 * Math.PI) / n;
      return new T.Vector3(
        lean * t * t + Math.cos(a) * r,
        (h + 0.32) * t - 0.32,
        0.14 * Math.sin(4 * t) + Math.sin(a) * r,
      );
    });
  let last = trunk(0, 0.59);
  for (let i = 1; i <= rings; i++) {
    const t = i / rings,
      r = 0.21 + 0.22 * (1 - t) ** 2;
    const rim = trunk(t, r + 0.033);
    g.band(
      last,
      rim,
      new T.Color(0x885339),
      new T.Color(i % 3 ? 0xbe8956 : 0xb37a49),
    );
    last = far ? rim : trunk(t + 0.008, r - 0.006);
    if (!far) g.band(rim, last, new T.Color(0x72432c));
  }
  const base = new T.Vector3(lean, h, -0.106);
  for (let j = 0; j < 13; j++) {
    const angle = j * 2.4 + 0.2 * k,
      c = Math.cos(angle),
      s = Math.sin(angle);
    const high = j / 12,
      length = 3.28 - 0.98 * high + 0.22 * Math.sin(7 * j);
    const green = new T.Color(
      [0x167550, 0x31934c, 0x58aa42, 0x87ba3e][Math.floor(high * 3.99)],
    );
    const point = (t: number, w = 0, dy = 0) =>
      base
        .clone()
        .add(
          new T.Vector3(
            c * t * length - s * w,
            (3.2 + high * 1.7) * t - (4.55 - high * 1.26) * t * t + dy,
            s * t * length + c * w,
          ),
        );
    const steps = far ? 5 : 13;
    for (let i = 0; i < steps; i++) {
      const t = i / steps,
        u = (i + 1) / steps;
      const width =
        (0.14 + 0.47 * Math.sin(Math.PI * t) ** 0.68) * (1 - 0.24 * high);
      const tint = green
        .clone()
        .multiplyScalar(0.68 + 0.35 * t + 0.1 * Math.sin(14 * i + j));
      for (const sign of [-1, 1]) {
        const root = point(t),
          next = point(u),
          edge = point(t, sign * 0.045, -0.018);
        g.face(root, next, edge, tint);
        g.face(edge, next, point(u, sign * 0.045, -0.018), tint);
        const fan = sign * width;
        const mid = point(t + 0.045, fan * 0.56, -width * 0.19);
        const tip = point(
          t + 0.115 + high * 0.035,
          fan,
          -width * (0.49 + 0.23 * Math.sin(i * 4 + j)),
        );
        const end = point(u, fan * 0.51, -width * 0.2);
        const light = tint.clone().multiplyScalar(1.24);
        g.face(root, next, mid, tint, light, tint);
        g.face(mid, next, end, tint, light, light);
        g.face(mid, end, tip, tint, light, light);
      }
    }
  }
  coconuts(b, base, k, far);
  b.coloredPart(g.geometry());
  const m = b.mesh();
  m.material.side = T.DoubleSide;
  m.material.userData.leaves = true;
  return m;
}
