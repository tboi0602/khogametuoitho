import * as T from "three";

// Islands and buildings are merged for drawing. Give the camera a separate
// spatial index so a short ray doesn't scan the triangles of an entire level.
// Buckets share the source vertices and material and are never drawn.
const CELL = 2;

export function cameraObstacles(roots: readonly T.Object3D[]) {
  const obstacles: T.Object3D[] = [];
  for (const root of roots) {
    root.updateWorldMatrix(true, true);
    root.traverse(object => {
      if (!(object instanceof T.Mesh)) return;
      const source: T.BufferGeometry = object.geometry;
      const positions = source.getAttribute("position");
      const length = source.index?.count ?? positions.count;
      if (length < 300 || Array.isArray(object.material) || source.drawRange.count !== Infinity || source.drawRange.start !== 0) {
        obstacles.push(object);
        return;
      }
      const cells = new Map<string, { indices: number[]; box: T.Box3 }>();
      const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
      const centre = new T.Vector3();
      const vertex = (i: number) => source.index?.getX(i) ?? i;
      for (let i = 0; i < length; i += 3) {
        const ia = vertex(i), ib = vertex(i + 1), ic = vertex(i + 2);
        a.fromBufferAttribute(positions, ia);
        b.fromBufferAttribute(positions, ib);
        c.fromBufferAttribute(positions, ic);
        centre.copy(a).add(b).add(c).multiplyScalar(1 / (3 * CELL)).floor();
        const key = centre.x + "/" + centre.y + "/" + centre.z;
        let cell = cells.get(key);
        if (!cell) {
          cell = { indices: [], box: new T.Box3() };
          cells.set(key, cell);
        }
        cell.indices.push(ia, ib, ic);
        // Include the full triangle, even where it crosses a cell boundary.
        cell.box.expandByPoint(a).expandByPoint(b).expandByPoint(c);
      }
      for (const { indices, box } of cells.values()) {
        const geometry = new T.BufferGeometry();
        geometry.setAttribute("position", positions);
        geometry.setIndex(indices);
        geometry.boundingBox = box;
        geometry.boundingSphere = box.getBoundingSphere(new T.Sphere());
        const part = new T.Mesh(geometry, object.material);
        part.matrixAutoUpdate = false;
        part.matrix.copy(object.matrixWorld);
        part.matrixWorld.copy(object.matrixWorld);
        part.layers.mask = object.layers.mask;
        obstacles.push(part);
      }
    });
  }
  return obstacles;
}
