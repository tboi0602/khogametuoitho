import { expect, it } from "vitest";
import { kinds } from "../../../logic/solo/items";
import { disposeTree } from "../characters/doll/material";
import { weaponMesh } from "./solo-weapons";

it.each(kinds)("builds a finite, colored Three.js model for %s", (kind) => {
  const model = weaponMesh(kind);
  try {
    const geometry = model.geometry;
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    expect([...box.min.toArray(), ...box.max.toArray()].every(Number.isFinite)).toBe(true);
    expect(box.max.z - box.min.z).toBeGreaterThan(0.2);
    expect(geometry.getAttribute("color").count).toBe(geometry.getAttribute("position").count);
  } finally {
    disposeTree(model);
  }
});
