import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { pattern } from "./finishes";
import type { Finish, AddBox } from "../../../logic/maps/geometry";

// Batch static props and collision surfaces by material, keeping a constant texel scale.
export function scenery(room: T.Group) {
  const batches = new Map<Finish, T.BufferGeometry[]>();
  function add(
    g: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    color: number,
    finish: Finish = "grain",
  ) {
    const c = new T.Color(color);
    const rgb = [];
    for (let i = 0; i < g.attributes.position.count; i++)
      rgb.push(c.r, c.g, c.b);
    g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    g.translate(x, y, z);
    const list = batches.get(finish) ?? [];
    list.push(g);
    batches.set(finish, list);
  }
  const box: AddBox = (x, y, z, w, h, d, color, finish = "grain") => {
    if (finish === "boundary") return;
    const g = new T.BoxGeometry(w, h, d);
    const uv = g.attributes.uv;
    const unit = finish === "tile" ? 1.9 : finish === "wood" ? 2.65 : 1;
    if (finish !== "crate")
      for (let i = 0; i < 24; i++) {
        uv.setXY(
          i,
          (uv.getX(i) * (i < 8 ? d : w)) / unit,
          (uv.getY(i) * (i >= 8 && i < 16 ? d : h)) / unit,
        );
      }
    add(g, x, y, z, color, finish);
  };
  function beam(a: number[], b: number[], r: number, color: number) {
    const end = new T.Vector3(...b),
      start = new T.Vector3(...a);
    const middle = start.clone().lerp(end, 0.5);
    const g = new T.CylinderGeometry(r, r, end.distanceTo(start), 7);
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        end.sub(start).normalize(),
      ),
    );
    add(g, middle.x, middle.y, middle.z, color);
  }
  function flush() {
    for (const [finish, parts] of batches) {
      const mesh = new T.Mesh(
        mergeGeometries(parts),
        new T.MeshLambertMaterial({ vertexColors: true, map: pattern(finish) }),
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      room.add(mesh);
    }
  }
  return { box, add, beam, flush };
}
export type Scenery = ReturnType<typeof scenery>;
