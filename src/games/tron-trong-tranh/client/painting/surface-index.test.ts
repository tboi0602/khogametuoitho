import { it, expect } from "vitest";
import { BufferGeometry, Float32BufferAttribute } from "three";
import { side, rows } from "../../logic/paint/skin";
import { brush } from "./brush";
import { surfacePaint } from "./surface-paint";

it("restores the same RGBA texels without replaying the baked stroke prefix", () => {
  const g = new BufferGeometry();
  g.setAttribute(
    "position",
    new Float32BufferAttribute([0, 0.5, 0, 0.001, 0.5, 0, 0, 0.501, 0], 3),
  );
  g.setAttribute(
    "uv",
    new Float32BufferAttribute([0.1, 0.1, 0.101, 0.1, 0.1, 0.101], 2),
  );
  let visits = 0;
  const paint = surfacePaint(() => {
    visits++;
    return g;
  });
  const ink = brush();
  ink.remember();
  for (let i = 0; i < 2200; i++)
    ink.dab({ x: i % 2 ? 0.03 : 0, y: 0.5, z: 0 }, 0x22cc55, 7);
  paint.sync(ink.skin);
  const saved = paint.data.slice();
  ink.remember();
  ink.dab({ x: 0, y: 0.5, z: 0 }, 0xbb3377, 12);
  paint.sync(ink.skin);
  expect(paint.data.some((v, i) => v !== saved[i])).toBe(true);
  visits = 0;
  ink.undo();
  paint.sync(ink.skin);
  expect(visits).toBeLessThan(500);
  expect(paint.data.every((v, i) => v === saved[i])).toBe(true);
});

it("fully covers a filled base under a sub-texel sliver and its four filter taps", () => {
  const g = new BufferGeometry();
  g.setAttribute(
    "position",
    new Float32BufferAttribute([0, 0.5, 0, 0.001, 0.5, 0, 0, 0.501, 0], 3),
  );
  const uv = (x: number, y: number) => [x / side, y / (rows * 6)];
  g.setAttribute(
    "uv",
    new Float32BufferAttribute(
      [...uv(50, 50), ...uv(50.2, 50), ...uv(50, 50.2)],
      2,
    ),
  );
  const paint = surfacePaint(() => g),
    ink = brush();
  ink.fill(0xffde99);
  paint.sync(ink.skin);
  ink.remember();
  ink.dab({ x: 0, y: 0.5, z: 0 }, 0x19254b, 20);
  paint.sync(ink.skin);
  const sample = (x: number, y: number) =>
    Array.from(paint.data.slice(4 * (x + y * side), 4 * (x + y * side + 1)));
  for (const x of [49, 50])
    for (const y of [49, 50]) expect(sample(x, y)).toEqual([25, 37, 75, 255]);
  ink.undo();
  paint.sync(ink.skin);
  expect(sample(50, 50)).toEqual([255, 222, 153, 255]);
});
