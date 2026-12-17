import * as T from "three";
import type { shapes } from "../../../shapes";

// The husk has three shallow ridges and narrows towards the stem.
function husk(seed: number, far: boolean) {
  const profile = far
    ? [
        [0, -0.38],
        [0.28, -0.13],
        [0.24, 0.15],
        [0, 0.34],
      ]
    : [
        [0, -0.38],
        [0.068, -0.355],
        [0.225, -0.245],
        [0.28, -0.09],
        [0.272, 0.067],
        [0.216, 0.21],
        [0.107, 0.306],
        [0, 0.34],
      ];
  const g = new T.LatheGeometry(
    profile.map(([x, y]) => new T.Vector2(x, y)),
    far ? 6 : 12,
  );
  const p = g.getAttribute("position"),
    rgb: number[] = [];
  const skin = new T.Color([0x9cbb3b, 0xc0c545, 0x8da938, 0xd9b438][seed % 4]);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      a = Math.atan2(p.getX(i), p.getZ(i));
    const ridge = Math.cos(a * 3 + seed + 0.25 * y);
    const r = 1 + 0.092 * ridge;
    p.setXYZ(i, p.getX(i) * r, y, p.getZ(i) * r);
    const c = skin
      .clone()
      .lerp(new T.Color(0x633822), Math.max(0, (-y - 0.247) * 7.4))
      .multiplyScalar(0.85 + 0.16 * ridge + 0.29 * y);
    rgb.push(c.r, c.g, c.b);
  }
  g.computeVertexNormals();
  g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  g.deleteAttribute("uv");
  return g.toNonIndexed();
}

export function coconuts(
  b: ReturnType<typeof shapes>,
  base: T.Vector3,
  k: number,
  far: boolean,
) {
  for (let j = 0; j < 3; j++) {
    const a = k * 0.72 + (j * 2 * Math.PI) / 3;
    const joint = base
      .clone()
      .add(new T.Vector3(0.48 * Math.cos(a), -0.085, 0.48 * Math.sin(a)));
    b.rod(0x777229, base.toArray(), joint.toArray(), 0.067, 0.042);
    for (const side of [-1, 1]) {
      const seed = 2 * j + k + (side + 1) / 2;
      const dir = new T.Vector3(
        Math.cos(a + side * 0.44),
        0,
        Math.sin(a + side * 0.44),
      );
      const size = 0.84 + 0.14 * Math.sin(seed * 5);
      const center = base.clone().addScaledVector(dir, 0.598);
      center.y -= side === 1 ? 0.64 : 0.43;
      const tilt = new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        dir.clone().multiplyScalar(-0.38).setY(1).normalize(),
      );
      b.coloredPart(
        husk(seed, far)
          .scale(size, size, size)
          .applyQuaternion(tilt)
          .translate(...center.toArray()),
      );

      const cap = new T.Vector3(0, 0.28 * size, 0)
        .applyQuaternion(tilt)
        .add(center);
      b.rod(0x83822f, joint.toArray(), cap.toArray(), 0.036, 0.032);
      if (far) continue;
      b.rod(
        0x59682b,
        cap.toArray(),
        cap
          .clone()
          .add(new T.Vector3(0, 0.075, 0))
          .toArray(),
        0.127 * size,
        0.038,
      );
    }
  }
}
