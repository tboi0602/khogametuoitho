import * as T from "three";
import { expect, it } from "vitest";
import { PART_INDEX } from "../../../../../logic/ragdoll/anatomy";
import { fabric } from "./fabric";
import { slingBag } from "./sling-bag";

it("runs a continuous strap over the shoulder and behind the bib, with the bag clear of the resting hand", () => {
  const f = fabric();
  slingBag(f);
  const g = f.finish();
  const { position, skinIndex } = g.attributes;
  const point = (i: number) => new T.Vector3().fromBufferAttribute(position, i);
  const linked = Array.from({ length: position.count }, () => new Set<number>());
  const faces = g.index!.array;
  for (let i = 0; i < faces.length; i += 3) {
    const [a, b, c] = [faces[i], faces[i + 1], faces[i + 2]];
    linked[a].add(b);
    linked[b].add(c);
    linked[c].add(a);
  }
  const shoulder = linked.findIndex((_, i) => position.getY(i) > 1.65);
  expect(shoulder).toBeGreaterThanOrEqual(0);
  const strap = new Set([shoulder]);
  for (const i of strap) for (const j of linked[i]) strap.add(j);
  const chest = [...strap].map(point).filter(p => p.y > 1.25 && p.y < 1.42);
  expect(chest.some(p => p.z > 0.25)).toBe(true);
  expect(chest.some(p => p.z < -0.24)).toBe(true);
  expect(chest.every(p => Math.hypot(p.x, p.z) > 0.23)).toBe(true);

  const bag = new T.Box3();
  for (let i = 0; i < position.count; i++) {
    if (strap.has(i)) continue;
    expect(skinIndex.getX(i)).toBe(PART_INDEX.pelvis);
    bag.expandByPoint(point(i));
  }
  expect(bag.min.z).toBeGreaterThan(0.16);
  const anchors = [...strap].map(point).filter(p => bag.containsPoint(p));
  expect(anchors.some(p => p.x < 0.14)).toBe(true);
  expect(anchors.some(p => p.x > 0.24)).toBe(true);
  g.dispose();
});
