import { expect, it } from "vitest";
import { packRotation, unpackRotation } from "./snapshot";

it("keeps unit rotations within 0.15 degrees across all omitted components and signs", () => {
  expect(packRotation(0, 0, 0, 1)).toBe(3);
  let worst = 0;
  for (let i = 0; i < 4096; i++) {
    const v = [Math.cos(i * 0.3), Math.sin(i * 0.59), Math.sin(i * 0.2), Math.cos(i * 0.97)];
    const n = Math.hypot(...v);
    const [x,y,z,w] = v.map(a => a / n);
    const code = packRotation(x,y,z,w);
    const [a,b,c,d] = unpackRotation(JSON.parse(JSON.stringify(code)));
    const dot = Math.abs(a*x + b*y + c*z + d*w);
    worst = Math.max(worst, 2 * Math.acos(Math.min(1, dot)) * 180 / Math.PI);
  }
  expect(worst).toBeLessThan(0.15);
  for (const q of [[0.5, -0.5, 0.5, -0.5], [0, Math.SQRT1_2, -Math.SQRT1_2, 0]]) {
    const [x,y,z,w] = q;
    expect(packRotation(x,y,z,w)).toBe(packRotation(-x,-y,-z,-w));
    expect(Math.hypot(...unpackRotation(packRotation(x,y,z,w)))).toBeCloseTo(1, 10);
  }
});
