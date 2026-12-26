import * as T from "three";
import { expect, it } from "vitest";
import { HATS } from "../../../../logic/look";
import { clayMaterial } from "./material";
import { buildHat } from "./hats";
import { mergeClay } from "./merge-clay";

const meshesIn = (root: T.Object3D) => {
  const out: T.Mesh[] = [];
  root.traverse((o) => { if (o instanceof T.Mesh) out.push(o); });
  return out;
};
const triangles = (mesh: T.Mesh) => (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3;

it("keeps each piece's place, colour and surface in one mesh", () => {
  const red = new T.Mesh(new T.BoxGeometry(1, 1, 1), clayMaterial({ color: "#ff0000", roughness: 0.4 }, 0.1));
  const blue = new T.Mesh(new T.IcosahedronGeometry(0.5), clayMaterial({ color: "#0000ff", metalness: 0.5, flatShading: true }));
  const holder = new T.Group().add(blue);
  holder.position.y = 3;
  const [mesh, ...rest] = meshesIn(mergeClay([red, null, holder]));
  expect(rest).toHaveLength(0);
  expect(triangles(mesh)).toBe(12 + 20);
  expect(mesh.castShadow).toBe(true);
  const { position, color, clay } = mesh.geometry.attributes;
  const last = position.count - 1;
  expect(position.getY(0)).toBeCloseTo(0.5);
  expect(position.getY(last)).toBeGreaterThan(2.4);
  expect([color.getX(0), color.getZ(0), color.getX(last), color.getZ(last)]).toEqual([1, 0, 0, 1]);
  [0.4, 0, 0.1].forEach((value, k) => expect(clay.getComponent(0, k)).toBeCloseTo(value));
  [0.82, 0.5, 0.18].forEach((value, k) => expect(clay.getComponent(last, k)).toBeCloseTo(value));
});

it.each([...HATS.keys()].slice(1))("draws hat %i with every triangle and at most one mesh per side", (hat) => {
  const source = meshesIn(buildHat(hat, "#7cc6fe")!);
  const merged = meshesIn(mergeClay([buildHat(hat, "#7cc6fe")]));
  const sum = (list: T.Mesh[]) => list.reduce((total, mesh) => total + triangles(mesh), 0);
  expect(sum(merged)).toBe(sum(source));
  expect(merged.length).toBeLessThanOrEqual(2);
});
