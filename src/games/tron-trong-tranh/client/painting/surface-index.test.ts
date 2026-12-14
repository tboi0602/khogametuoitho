import { it, expect } from "vitest";
import { BufferGeometry, Float32BufferAttribute } from "three";
import { side, rows } from "../../logic/paint/skin";
import { brush } from "./brush";
import { surfacePaint } from "./surface-paint";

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
