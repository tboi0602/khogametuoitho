import { expect, it } from "vitest";
import type { Solid } from "../../../../logic/maps/geometry";
import { contactShapes } from "../../../../logic/maps/contact-shapes";
import { workshop } from "./workshop";
import type { Scenery } from "../scenery";

it("separates file fronts, labels and handles on both sides of a cabinet", () => {
  const b: Solid = {
    x: 0,
    y: 0.65,
    z: 0,
    w: 0.95,
    h: 1.3,
    d: 0.62,
    color: 0x72787d,
    finish: "metal",
    model: "cabinet",
  };
  const boxes: number[][] = [];
  const s = {
    box: (...args: number[]) => boxes.push(args),
  } as unknown as Scenery;
  expect(workshop(s, b)).toBe(true);
  for (const dir of [-1, 1]) {
    const faces = boxes.map(([x, y, z, w, h, d]) => ({
      x,
      y,
      w,
      h,
      depth: dir * z + d / 2,
    }));
    for (const [i, f] of faces.entries())
      for (const g of faces.slice(0, i)) {
        if (
          Math.abs(f.x - g.x) * 2 >= f.w + g.w ||
          Math.abs(f.y - g.y) * 2 >= f.h + g.h
        )
          continue;
        expect(Math.abs(f.depth - g.depth)).toBeGreaterThan(0.0005);
      }
  }
});

it("keeps the space under the billiard surface clear and supports balls and rails", () => {
  const b: Solid = {
    x: 0,
    y: 0.87,
    z: 0,
    w: 2.18,
    h: 0.26,
    d: 3.16,
    color: 0x1a7243,
    finish: "carpet",
    model: "pool_table",
  };
  const parts = contactShapes(b);
  const top = b.y + b.h / 2;
  expect(Math.min(...parts.map((p) => p.y - p.h / 2))).toBeCloseTo(0.74);
  const at = (x: number, z: number) =>
    Math.max(
      ...parts
        .filter(
          (p) =>
            Math.abs(p.x - b.x - x) <= p.w / 2 &&
            Math.abs(p.z - b.z - z) <= p.d / 2,
        )
        .map((p) => p.y + p.h / 2),
    );
  expect(at(0, 0)).toBeCloseTo(top);
  expect(at(1, 0)).toBeCloseTo(top + 0.094);
  expect(at(0.05, 0.92)).toBeCloseTo(top + 0.128);
  expect(at(0, -0.61)).toBeCloseTo(top + 0.128);
});
