import { expect, it } from "vitest";
import { orchard } from "../../../../../logic/solo/maps/orchard";
import { solidShapes } from "../../../solid-shapes";
import { coconutPalms, mangoGrove } from "./grove";
import { porchFlag } from "./flag";

it("adds harvest shake only to the picked crown and resumes the breeze after missed frames", () => {
  const { crowns, update } = mangoGrove(solidShapes(), orchard.garden!);
  const wind = mangoGrove(solidShapes(), orchard.garden!);
  const matrices = crowns.instanceMatrix;
  const base = wind.update([], 5.08, 0.5);
  const sway = update([[0, 5]], 5.08, 0.5);
  expect(Math.max(...base.map(Math.abs))).toBeLessThan(0.11);
  expect(sway[0] - base[0]).toBeGreaterThan(0.2);
  expect(matrices.array.slice(16)).toEqual(wind.crowns.instanceMatrix.array.slice(16));
  const initial = base.slice();
  wind.update([], 8, 1.5);
  update([], 8, 1.5);
  expect(sway).not.toEqual(initial);
  expect(matrices.array).toEqual(wind.crowns.instanceMatrix.array);
  const version = matrices.version;
  update([], 8.01, 1.51);
  expect(matrices.version).toBe(version);
});

it("rocks palm fronds as one batch with each crown pinned to its trunk", () => {
  const { tops, update } = coconutPalms(solidShapes(), orchard.garden!);
  const before = tops.instanceMatrix.array.slice();
  update(1);
  const after = tops.instanceMatrix.array;
  expect(after).not.toEqual(before);
  expect(tops.count).toBe(orchard.garden!.palms.length);
  for (let i = 12; i < before.length; i += 16) {
    expect(after.slice(i, i + 3)).toEqual(before.slice(i, i + 3));
  }
  const version = tops.instanceMatrix.version;
  update(1.01);
  expect(tops.instanceMatrix.version).toBe(version);
});

it("animates the flag by updating only the shader clock", () => {
  const { mesh, update } = porchFlag();
  const position = mesh.geometry.getAttribute("position");
  const initial = position.array.slice();
  update(1.7);
  expect(mesh.material.uniforms.clock.value).toBe(1.7);
  expect(position.array).toEqual(initial);
});
