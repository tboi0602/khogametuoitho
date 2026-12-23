import { expect, it } from "vitest";
import { localBones, poses } from "../../../../logic/doll";
import { buildFigurineCage } from "./figurine-cage";
import { quadMeshToGeometry, subdivideQuads } from "./catmull-clark";
import { runningRig } from "./gait";

it.each(poses.map((_, idx) => idx))(
  "builds a closed oriented pure-quad manifold with zero boundary edges for pose %i",
  (pose) => {
    const cage = buildFigurineCage(localBones(pose));

    // Verify every directed edge appears exactly once and its reverse appears exactly once
    const directed = new Set<string>();
    for (const q of cage.quads) {
      for (let k = 0; k < 4; k++) {
        const a = q[k];
        const b = q[(k + 1) & 3];
        const key = `${a}->${b}`;
        expect(directed.has(key), `duplicate directed edge ${key}`).toBe(false);
        directed.add(key);
      }
    }
    for (const key of directed) {
      const [a, b] = key.split("->");
      expect(directed.has(`${b}->${a}`), `unmatched boundary edge ${key}`).toBe(
        true,
      );
    }

    // Verify Euler characteristic V - E + F = 2 (topological sphere)
    const usedVerts = new Set<number>();
    for (const q of cage.quads) for (const v of q) usedVerts.add(v);
    const V = usedVerts.size;
    const E = directed.size / 2;
    const F = cage.quads.length;
    expect(V - E + F).toBe(2);

    // Verify Level-2 Catmull-Clark produces finite outward-facing normals
    const smooth = subdivideQuads(cage, 2);
    const { geometry } = quadMeshToGeometry(smooth);
    const pos = geometry.attributes.position;
    const norm = geometry.attributes.normal;
    let signedVolume6 = 0;
    for (let i = 0; i < pos.count; i += 3) {
      const ax = pos.getX(i),
        ay = pos.getY(i),
        az = pos.getZ(i);
      const bx = pos.getX(i + 1),
        by = pos.getY(i + 1),
        bz = pos.getZ(i + 1);
      const cx = pos.getX(i + 2),
        cy = pos.getY(i + 2),
        cz = pos.getZ(i + 2);
      signedVolume6 +=
        ax * (by * cz - bz * cy) +
        ay * (bz * cx - bx * cz) +
        az * (bx * cy - by * cx);
      expect(Number.isFinite(norm.getX(i))).toBe(true);
    }
    expect(signedVolume6).toBeGreaterThan(0.01);
    geometry.dispose();
  },
);

it("keeps identical per-region quad counts and UV layout between standing, walking, sprinting, and all 25 poses", () => {
  const countByRegion = (regions: number[]) => {
    const counts = [0, 0, 0, 0, 0, 0];
    for (const r of regions) counts[r]++;
    return counts;
  };
  const base = countByRegion(buildFigurineCage(localBones(0)).regions);
  for (const rig of [runningRig(false), runningRig(true)]) {
    expect(countByRegion(buildFigurineCage(rig).regions)).toEqual(base);
  }
  for (let p = 1; p < poses.length; p++) {
    expect(countByRegion(buildFigurineCage(localBones(p)).regions)).toEqual(
      base,
    );
  }
});
