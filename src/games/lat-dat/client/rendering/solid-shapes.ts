import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Bake small painted details into a single vertex-coloured draw call.
export function solidShapes() {
  const parts: T.BufferGeometry[] = [];
  function add(g: T.BufferGeometry, color: string | ((height: number) => string), x = 0, y = 0, z = 0, yaw = 0) {
    g.deleteAttribute("uv");
    const positions = g.getAttribute("position");
    const data = new Float32Array(positions.count * 3),
      paint = new T.Color();
    if (typeof color === "string") paint.set(color);
    for (let i = 0; i < positions.count; i++) {
      if (typeof color === "function") paint.set(color(positions.getY(i)));
      paint.toArray(data, i * 3);
    }
    g.setAttribute("color", new T.BufferAttribute(data, 3));
    g.rotateY(yaw).translate(x, y, z);
    parts.push(g);
  }
  function box(color: string, w: number, h: number, d: number, x = 0, y = 0, z = 0, yaw = 0) {
    add(new T.BoxGeometry(w, h, d), color, x, y, z, yaw);
  }
  function mesh() {
    // Preserve shared vertices on spheres, cylinders and boxes. Only supply
    // sequential indices where needed to merge a mix of both geometry types.
    if (parts.some((p) => p.index)) {
      for (const part of parts) {
        if (part.index) continue;
        const count = part.getAttribute("position").count;
        const indices = count >= 65536 ? new Uint32Array(count) : new Uint16Array(count);
        for (let i = 0; i < count; i++) indices[i] = i;
        part.setIndex(new T.BufferAttribute(indices, 1));
      }
    }
    const geometry = mergeGeometries(parts)!;
    parts.forEach((p) => p.dispose());
    const m = new T.Mesh(geometry, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  function empty() {
    return parts.length === 0;
  }
  return { add, box, mesh, empty };
}
export type Shapes = ReturnType<typeof solidShapes>;
