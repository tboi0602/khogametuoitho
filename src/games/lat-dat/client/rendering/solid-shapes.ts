import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Bake small painted details into a single vertex-coloured draw call.
export function solidShapes() {
  const parts: T.BufferGeometry[] = [];
  function add(shape: T.BufferGeometry, color: string, x = 0, y = 0, z = 0, yaw = 0) {
    const g = shape.index ? shape.toNonIndexed() : shape;
    if (g !== shape) shape.dispose();
    g.deleteAttribute("uv");
    const data = new Float32Array(g.getAttribute("position").count * 3),
      paint = new T.Color(color);
    for (let i = 0; i < data.length; i += 3) paint.toArray(data, i);
    g.setAttribute("color", new T.BufferAttribute(data, 3));
    g.rotateY(yaw).translate(x, y, z);
    parts.push(g);
  }
  function box(color: string, w: number, h: number, d: number, x = 0, y = 0, z = 0, yaw = 0) {
    add(new T.BoxGeometry(w, h, d), color, x, y, z, yaw);
  }
  function mesh() {
    const geometry = mergeGeometries(parts)!;
    parts.forEach((p) => p.dispose());
    const m = new T.Mesh(
      geometry,
      new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    );
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  return { add, box, mesh };
}
export type Shapes = ReturnType<typeof solidShapes>;
