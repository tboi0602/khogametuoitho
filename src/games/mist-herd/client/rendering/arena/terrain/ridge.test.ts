import { expect, it } from "vitest";
import { ridge } from "./ridge";

it("joins each mountain course to the next with no open edges above ground", () => {
  for (const far of [true, false]) {
    const p = ridge("oak", far).attributes.position;
    const edges = new Map<string, number>();
    for (let i = 0; i < p.count; i += 3) {
      for (let j = 0; j < 3; j++) {
        const a = i + j,
          b = i + ((j + 1) % 3);
        if (p.getY(a) < 0 && p.getY(b) < 0) continue;
        const key = [a, b]
          .map((v) => [p.getX(v), p.getY(v), p.getZ(v)].join(","))
          .sort()
          .join("|");
        edges.set(key, (edges.get(key) ?? 0) + 1);
      }
    }
    expect(edges.size).toBeGreaterThan(0);
    expect(new Set(edges.values())).toEqual(new Set([2]));
  }
});
