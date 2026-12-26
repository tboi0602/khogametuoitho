import { describe, expect, it } from "vitest";
import * as T from "three";
import { bodyDistance, sculptBody } from "./sculpt";
import { skinWeights } from "./skeleton";

describe("sculpted doll body", () => {
  const started = performance.now();
  const sculpt = sculptBody();
  const elapsed = performance.now() - started;

  it("builds one closed-looking surface quickly", () => {
    const triangles = sculpt.positions.length / 9;
    expect(triangles).toBeGreaterThan(8000);
    expect(triangles).toBeLessThan(60000);
    expect(elapsed).toBeLessThan(3000);
  });

  it("stands from the floor to the top of the head", () => {
    const box = new T.Box3().setFromArray(sculpt.positions);
    expect(box.min.y).toBeLessThan(0.02);
    expect(box.max.y).toBeGreaterThan(2.1);
    expect(box.max.y).toBeLessThan(2.25);
  });

  it("winds every face outward and keeps arms and legs apart from the body below the joints", () => {
    const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3();
    let inward = 0;
    for (let v = 0; v < sculpt.positions.length / 3; v += 3) {
      a.fromArray(sculpt.positions, v * 3); b.fromArray(sculpt.positions, v * 3 + 3); c.fromArray(sculpt.positions, v * 3 + 6);
      const face = b.clone().sub(a).cross(c.clone().sub(a));
      // Same rule as the build: the face agrees with the average of its vertex normals.
      n.fromArray(sculpt.normals, v * 3).add(new T.Vector3().fromArray(sculpt.normals, v * 3 + 3)).add(new T.Vector3().fromArray(sculpt.normals, v * 3 + 6));
      if (face.dot(n) < 0) inward++;
    }
    expect(inward).toBe(0);
    // Gaps that must stay open: armpit-to-hip side, and between the knees.
    // The hand must be free from the hip in the fallback just as in doll.glb.
    let joined = 0;
    for (let v = 0; v < sculpt.groups.length; v += 3) {
      if (sculpt.positions[v * 3 + 1] > 1.2) continue;
      const arm = (i: number) => sculpt.groups[i].startsWith("arm");
      if (arm(v) !== arm(v + 1) || arm(v) !== arm(v + 2)) joined++;
    }
    expect(joined).toBe(0);
    expect(bodyDistance(0.24, 1.15, 0)).toBeGreaterThan(0);
    expect(bodyDistance(0.2525, 1.3, 0)).toBeGreaterThan(0);
    expect(bodyDistance(0, 0.43, 0)).toBeGreaterThan(0);
  });

  it("gives every vertex skin weights that sum to one", () => {
    const { weight } = skinWeights(sculpt.positions, sculpt.kinds, sculpt.groups);
    for (let v = 0; v < weight.length; v += 4) {
      const sum = weight[v] + weight[v + 1] + weight[v + 2] + weight[v + 3];
      expect(Math.abs(sum - 1)).toBeLessThan(1e-4);
    }
  });
});
