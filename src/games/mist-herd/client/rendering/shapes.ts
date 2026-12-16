import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Bake solid colors into one vertex buffer per moving part.
export function shapes(soft = false, facet = false) {
  const parts: T.BufferGeometry[] = [];
  function add(
    g: T.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tilt = 0,
    roll = 0,
  ) {
    const part = g.index ? g.toNonIndexed() : g;
    part.deleteAttribute("uv");
    part.scale(w, h, d).rotateX(tilt).rotateZ(roll).translate(x, y, z);
    if (facet) {
      const smooth = part.getAttribute("normal").clone();
      part.computeVertexNormals();
      const normals = part.getAttribute("normal");
      for (let i = 0; i < normals.count; i++)
        normals.setXYZ(
          i,
          0.4 * normals.getX(i) + 0.6 * smooth.getX(i),
          0.4 * normals.getY(i) + 0.6 * smooth.getY(i),
          0.4 * normals.getZ(i) + 0.6 * smooth.getZ(i),
        );
      part.normalizeNormals();
    }
    const c = new T.Color(color),
      n = part.getAttribute("position").count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const light = soft
        ? 0.89 + 0.11 * part.getAttribute("normal").getY(i)
        : 1;
      colors[i * 3] = c.r * light;
      colors[i * 3 + 1] = c.g * light;
      colors[i * 3 + 2] = c.b * light;
    }
    part.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts.push(part);
  }
  return {
    coloredPart(geometry: T.BufferGeometry) {
      parts.push(geometry);
    },
    lobe(
      color: number,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      seed: number,
      far = false,
    ) {
      const g = new T.IcosahedronGeometry(0.5, far ? 0 : 1),
        p = g.getAttribute("position");
      for (let i = 0; i < p.count; i++) {
        const a = p.getX(i),
          b = p.getY(i),
          c = p.getZ(i),
          f =
            1 +
            (soft ? 0.065 : 0.115) *
              Math.sin(seed + 8 * a + 4 * c) *
              Math.cos(7 * b + seed);
        // Even the lowest-detail icosahedron needs continuous radial normals.
        if (soft) g.getAttribute("normal").setXYZ(i, 2 * a, 2 * b, 2 * c);
        p.setXYZ(i, a * f, b * f, c * f);
      }
      add(g, color, x, y, z, w, h, d);
      const c = g.getAttribute("color");
      for (let i = 0; i < c.count; i++) {
        const shade = soft
          ? 0.99 + (0.37 * (p.getY(i) - y)) / h
          : 0.84 + (0.68 * (p.getY(i) - y)) / h;
        c.setXYZ(i, c.getX(i) * shade, c.getY(i) * shade, c.getZ(i) * shade);
      }
    },
    rod(
      color: number,
      from: [number, number, number],
      to: [number, number, number],
      r: number,
      end = r,
    ) {
      const start = new T.Vector3(...from),
        delta = new T.Vector3(...to).sub(start),
        mid = start.addScaledVector(delta, 0.5);
      const g = new T.CylinderGeometry(end, r, delta.length(), facet ? 6 : 7);
      g.applyQuaternion(
        new T.Quaternion().setFromUnitVectors(
          new T.Vector3(0, 1, 0),
          delta.normalize(),
        ),
      );
      add(g, color, mid.x, mid.y, mid.z, 1, 1, 1);
    },
    box: (
      ...args: Parameters<typeof add> extends [unknown, ...infer A] ? A : never
    ) => add(new T.BoxGeometry(), ...args),
    gem: (
      ...args: Parameters<typeof add> extends [unknown, ...infer A] ? A : never
    ) =>
      add(
        soft
          ? facet
            ? new T.IcosahedronGeometry(0.5, args[4] > 0.34 ? 1 : 0)
            : new T.SphereGeometry(0.5, 10, 7)
          : new T.DodecahedronGeometry(0.5),
        ...args,
      ),
    cone: (
      color: number,
      x: number,
      y: number,
      z: number,
      r: number,
      h: number,
    ) => add(new T.ConeGeometry(r, h, 8), color, x, y, z, 1, 1, 1),
    mesh: () =>
      new T.Mesh(
        mergeGeometries(parts),
        new T.MeshLambertMaterial({ vertexColors: true, flatShading: !soft }),
      ),
  };
}
