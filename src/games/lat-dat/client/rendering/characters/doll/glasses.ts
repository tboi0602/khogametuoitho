import * as T from "three";
import { clayMaterial } from "./material";
import { HEAD_CENTER, HEAD_R } from "./proportions";

// The rims follow the cheek curve. Open frames leave the animated eyes
// visible, while the three sunglass styles have solid, reflective lenses.
export function buildGlasses(style: number) {
  if (!style) return null;
  const group = new T.Group();
  group.scale.setScalar(HEAD_R);
  group.position.set(...HEAD_CENTER);
  const frame = clayMaterial({ color: [0, 0x42333a, 0x313c58, 0x202638, 0xff436f, 0x8c305d, 0xf7b336, 0xffbb28, 0xf5ac39][style], roughness: 0.39 });
  const tinted = [3, 4, 6].includes(style);
  const glass = tinted ? clayMaterial({ color: style === 4 ? 0xba3967 : 0x203c59, roughness: 0.24 }) : null;
  function tube(points: T.Vector3[], w: number, closed = false) {
    const path = new T.CatmullRomCurve3(points, closed);
    group.add(new T.Mesh(new T.TubeGeometry(path, closed ? 32 : 8, w, 6, closed), frame));
  }
  for (const side of style === 8 ? [1] : [-1, 1]) {
    const points = Array.from({length: style === 7 ? 10 : 32}, (_, i) => {
      const a = Math.PI * 2 * i / (style === 7 ? 10 : 32);
      let x = Math.sin(a), y = Math.cos(a);
      if (style === 2 || style === 3) {
        x = Math.sign(x) * Math.sqrt(Math.abs(x));
        y = Math.sign(y) * Math.sqrt(Math.abs(y)) * 0.76;
      } else if (style === 4) {
        x **= 3;
        y = (13 * y - 5 * Math.cos(2*a) - 2 * Math.cos(3*a) - Math.cos(4*a) + 2) / 16;
      } else if (style === 5) y = 0.76 * y + 0.41 * x;
      else if (style === 6) y = y * 0.9 - 0.145 * Math.abs(x);
      else if (style === 7 && i % 2) { x *= 0.6; y *= 0.6; }
      return new T.Vector3(0.341 + x * 0.256, 0.039 + y * 0.233, 0);
    });
    const project = (x: number, y: number) => new T.Vector3(side * x, y, 1.102 - 0.31 * x * x);
    tube(points.map(p => project(p.x, p.y)), style === 3 ? 0.036 : 0.025, true);
    if (glass) {
      // Bake the reflection before triangulation so both lenses face out
      // after the nose, hair and glasses are merged into one draw.
      const lens = new T.ShapeGeometry(new T.Shape(points.map(p => new T.Vector2(side * p.x, p.y))));
      const pos = lens.attributes.position;
      for (let j = 0; j < pos.count; j++) pos.setZ(j, 1.102 - 0.31 * pos.getX(j) ** 2);
      lens.computeVertexNormals();
      const mesh = new T.Mesh(lens, glass);
      group.add(mesh);
    }
    if (style !== 8) tube([project(0.586, style === 5 ? 0.147 : 0.06), new T.Vector3(0.837 * side, 0.092, 0.742), new T.Vector3(side * 1.011, 0.053, 0.018)], 0.025);
  }
  if (style === 8) tube([new T.Vector3(0.574, -0.028, 1), new T.Vector3(0.62, -0.34, 0.89), new T.Vector3(0.78, -0.529, 0.62)], 0.014);
  else tube([new T.Vector3(-0.098, 0.051, 1.098), new T.Vector3(0, 0.081, 1.115), new T.Vector3(0.098, 0.051, 1.098)], 0.026);
  return group;
}
