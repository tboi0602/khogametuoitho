import * as T from "three";
import { expect, it } from "vitest";
import { solidShapes } from "./solid-shapes";

it("retains shared vertices and preserves triangle order, normals and colour in mixed batches", () => {
  const parts = solidShapes();
  const ball = new T.SphereGeometry(1, 12, 8);
  const rock = new T.IcosahedronGeometry(0.4);
  const count = ball.attributes.position.count + rock.attributes.position.count;
  const expected = [...ball.toNonIndexed().attributes.position.array, ...rock.attributes.position.array];
  parts.add(ball, "#ff0000");
  parts.add(rock, "#00ff00");
  const { geometry } = parts.mesh();
  expect(geometry.attributes.position.count).toBe(count);
  const expanded = geometry.toNonIndexed();
  const actual = expanded.attributes.position.array;
  expect(actual.length).toBe(expected.length);
  expect(expected.every((value, i) => value === actual[i])).toBe(true);
  expect(expanded.attributes.normal.count).toBe(expected.length / 3);
  expect(expanded.attributes.color.getX(0)).toBe(1);
  expect(expanded.attributes.color.getY(expected.length / 3 - 1)).toBe(1);
});
