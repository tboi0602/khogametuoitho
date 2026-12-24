import * as T from "three";
import { expect, it } from "vitest";
import type { Kit } from "./props";
import { sailFleet } from "./sail-fleet";

it("draws every visible copy where its node is, one mesh per model", () => {
  const gear = new T.MeshStandardMaterial();
  const kit: Kit = { gear, material: () => gear, mesh: (geometry, material) => new T.Mesh(geometry, material) };
  const fleet = sailFleet(kit);
  const nodes = [fleet.node("kite"), fleet.node("glider"), fleet.node("kite"), fleet.node("kite")];
  nodes.forEach((node, i) => { node.position.x = i; node.updateMatrixWorld(); });
  nodes[0].visible = false;
  fleet.update();
  const meshes = fleet.group.children as T.InstancedMesh[];
  expect(meshes.map((mesh) => mesh.count).sort()).toEqual([1, 2]);
  const kites = meshes.find((mesh) => mesh.count === 2)!;
  const matrix = new T.Matrix4();
  expect([0, 1].map((i) => { kites.getMatrixAt(i, matrix); return matrix.elements[12]; })).toEqual([2, 3]);
  nodes[0].visible = true;
  fleet.update();
  expect(kites.count).toBe(3);
  fleet.dispose();
});
