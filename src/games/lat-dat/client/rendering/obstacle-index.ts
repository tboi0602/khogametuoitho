import * as T from "three";

type Cell = { mesh: T.Object3D; box: T.Box3 };
type Branch = { box: T.Box3; children: [Branch, Branch] } | { box: T.Box3; cells: Cell[] };

// Build once per arena. A cell's true bounds may extend well beyond its grid
// coordinates (e.g. a long bridge), so split by centre but query whole boxes.
function build(cells: Cell[]): Branch {
  const box = new T.Box3();
  for (const cell of cells) box.union(cell.box);
  if (cells.length <= 8) return { box, cells };
  const size = box.getSize(new T.Vector3());
  const axis = size.x >= size.z && size.x >= size.y ? "x" : size.y > size.z ? "y" : "z";
  cells.sort((a, b) => a.box.min[axis] + a.box.max[axis] - b.box.min[axis] - b.box.max[axis]);
  const mid = cells.length >> 1;
  return { box, children: [build(cells.slice(0, mid)), build(cells.slice(mid))] };
}

/** Shared by the camera boom and label visibility, never includes moving bridges. */
export function obstacleIndex(meshes: readonly T.Object3D[]) {
  const root = build(meshes.map((mesh) => ({ mesh, box: new T.Box3().setFromObject(mesh) })));
  const point = new T.Vector3();
  const hits: T.Intersection[] = [];

  function collect(region: T.Box3, result: T.Object3D[], node = root) {
    if (!region.intersectsBox(node.box)) return;
    if ("children" in node) {
      collect(region, result, node.children[0]);
      collect(region, result, node.children[1]);
    } else {
      for (const cell of node.cells) if (region.intersectsBox(cell.box)) result.push(cell.mesh);
    }
  }

  function touches(ray: T.Raycaster, box: T.Box3) {
    return box.containsPoint(ray.ray.origin) ||
      (ray.ray.intersectBox(box, point) !== null && point.distanceToSquared(ray.ray.origin) <= ray.far * ray.far);
  }

  function blocked(ray: T.Raycaster, node = root): boolean {
    if (!touches(ray, node.box)) return false;
    if ("children" in node) return blocked(ray, node.children[0]) || blocked(ray, node.children[1]);
    for (const { mesh, box } of node.cells) {
      if (!touches(ray, box)) continue;
      hits.length = 0;
      ray.intersectObject(mesh, false, hits);
      if (hits.length) return true;
    }
    return false;
  }

  return { collect, blocked };
}

export type ObstacleIndex = ReturnType<typeof obstacleIndex>;
