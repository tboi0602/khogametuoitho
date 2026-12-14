import * as T from "three";
import { iceFields } from "../../../../logic/landforms";
import { seeded } from "../chunks";
import { shapes } from "../../shapes";

// The outline matches the simulation ellipse. Frost and trapped cracks are static.
export function frozenLakes() {
  const group = new T.Group(),
    frost = shapes(),
    random = seeded(134);
  const material = new T.MeshPhongMaterial({
    vertexColors: true,
    shininess: 76,
    specular: 0x99e9ff,
  });
  for (const { x, z, rx, rz } of iceFields) {
    const g = new T.RingGeometry(0.001, 1, 72, 14).rotateX(-Math.PI / 2);
    const pos = g.getAttribute("position"),
      colors: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i),
        v = pos.getZ(i),
        r = Math.hypot(u, v);
      const c = new T.Color(0x358ec3).lerp(
        new T.Color(0x92edff),
        0.22 + 0.21 * Math.sin(u * 8 + v * 6) + random() * 0.16,
      );
      c.lerp(new T.Color(0xf3fbff), T.MathUtils.smoothstep(r, 0.78, 1));
      colors.push(c.r, c.g, c.b);
    }
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    const lake = new T.Mesh(g, material);
    lake.position.set(x, 0.012, z);
    lake.scale.set(rx, 1, rz);
    lake.receiveShadow = true;
    group.add(lake);
    for (let i = 0; i < 23; i++) {
      const a = random() * Math.PI * 2;
      let u = 0.94 * Math.cos(a),
        v = 0.94 * Math.sin(a);
      for (let j = 0; j < 4; j++) {
        const next = a + (random() - 0.5) * 1.45,
          step = 0.04 + random() * 0.1;
        const m = u - step * Math.cos(next),
          n = v - step * Math.sin(next);
        frost.rod(
          0xc9f8ff,
          [x + rx * u, 0.021, z + rz * v],
          [x + rx * m, 0.021, z + rz * n],
          0.017 - j * 0.003,
          0.011 - j * 0.003,
        );
        u = m;
        v = n;
      }
    }
  }
  group.add(frost.mesh());
  return group;
}
