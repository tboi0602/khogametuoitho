import { Box3, InstancedMesh, Matrix4, MeshLambertMaterial, Vector3 } from "three";
import { expect, it } from "vitest";
import { fittings } from "../../../../logic/solo/maps/school/fittings";
import { depth, point, storey, wingBack, wings } from "../../../../logic/solo/maps/school/plan";
import { CampusMesh } from "./campus-mesh";
import { garden } from "./garden";

it("keeps the rendered branches and crowns clear of every classroom, including the upper floor", () => {
  const buildings = wings.map((wing) => {
    const a = point(wing, -wing.span / 2, wingBack(wing.id));
    const b = point(wing, wing.span / 2, depth / 2);
    const ridge = wing.base + storey * wing.floors + 2.08;
    return new Box3()
      .setFromPoints([new Vector3(a.x, 0.28, a.z), new Vector3(b.x, ridge, b.z)])
      .expandByVector(new Vector3(0.67, 0.05, 0.67));
  });
  const m = new CampusMesh(() => {});
  // Geometry and seeded placement use the production path without browser canvas textures.
  const paint = new MeshLambertMaterial();
  m.weathered = () => paint;
  m.contact = () => {};
  try {
    for (const tree of fittings()) if (tree.kind === "tree") garden(m, tree);
    const matrix = new Matrix4(),
      bounds = new Box3();
    const collisions: Vector3[] = [];
    let checked = 0;
    for (const mesh of m.flush().children) {
      if (!(mesh instanceof InstancedMesh)) continue;
      mesh.geometry.computeBoundingBox();
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        bounds.copy(mesh.geometry.boundingBox!).applyMatrix4(matrix);
        if (bounds.max.y < 2) continue;
        checked++;
        if (buildings.some((box) => box.intersectsBox(bounds))) collisions.push(bounds.getCenter(new Vector3()));
      }
    }
    expect(checked).toBeGreaterThan(0);
    expect(collisions).toEqual([]);
  } finally {
    m.dispose();
    paint.dispose();
  }
});
