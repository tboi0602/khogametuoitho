import { describe, expect, it } from "vitest";
import { fragmentShake } from "./camera-shake";

const blast = { id: 1, ownerId: "p0", x: 100, y: 100, age: 0, fragments: true };
describe("fragment camera shake", () => {
  it("shakes briefly for fragment explosions and settles completely", () => {
    expect(fragmentShake([blast], true, false)).not.toEqual({ x: 0, y: 0 });
    expect(fragmentShake([{ ...blast, age: .28 }], true, false)).toEqual({ x: 0, y: 0 });
    expect(fragmentShake([{ ...blast, fragments: false }], true, false)).toEqual({ x: 0, y: 0 });
    const crowded = fragmentShake(Array.from({ length: 20 }, () => blast), true, false);
    expect(Math.abs(crowded.x)).toBeLessThanOrEqual(4);
    expect(Math.abs(crowded.y)).toBeLessThanOrEqual(4);
  });
  it("stays steady when paused or reduced motion is enabled", () => {
    expect(fragmentShake([blast], false, false)).toEqual({ x: 0, y: 0 });
    expect(fragmentShake([blast], true, true)).toEqual({ x: 0, y: 0 });
  });
});
