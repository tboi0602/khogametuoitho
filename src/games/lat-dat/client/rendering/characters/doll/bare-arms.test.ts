import * as T from "three";
import { expect, it } from "vitest";
import { ARM_LENGTH, ARM_SCALE, PART_INDEX, TORSO_SCALE } from "../../../../logic/ragdoll/anatomy";
import { bareArms } from "./bare-arms";
import { fallbackDoll } from "./doll-mesh";
import { createRig } from "./skeleton";

it("keeps both armholes closed and the surface facing out through raises and deep pull-ups", () => {
  const mesh = fallbackDoll();
  const { bones } = createRig();
  bones[PART_INDEX.head].scale.setScalar(1.36);
  bones[PART_INDEX.head].position.y = bones[PART_INDEX.head].position.y * TORSO_SCALE - 0.055;
  const arms = bareArms(mesh, bones);
  const { position, normal } = arms.geometry.attributes;
  const indices = arms.geometry.index!.array;
  const edges = new Map<number, number>();
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  const face = new T.Vector3(), orientation = new T.Vector3();
  const down = new T.Vector3(0, -1, 0);
  try {
    // Only the lower waist and the neck are allowed to end in an open
    // boundary. Include the entire armhole and all faces on both arms.
    const first = indices.findIndex(index => position.getY(index) < 1.1);
    const start = first - first % 3;
    for (let i = start; i < indices.length; i++) {
      const j = indices[i], k = indices[i % 3 === 2 ? i - 2 : i + 1];
      const key = Math.min(j, k) * position.count + Math.max(j, k);
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
    const open = [...edges].filter(([key, count]) => {
      if (count === 2) return false;
      const y = position.getY(key % position.count);
      return count !== 1 || (y > 0.95 && y < 1.7);
    });
    expect(open).toHaveLength(0);

    function checkSurface() {
      let minFacing = 1;
      for (let i = start; i < indices.length; i += 3) {
        const j = indices[i], k = indices[i + 1], l = indices[i + 2];
        a.fromBufferAttribute(position, j);
        b.fromBufferAttribute(position, k).sub(a);
        c.fromBufferAttribute(position, l).sub(a);
        face.crossVectors(b, c).normalize();
        orientation.fromBufferAttribute(normal, j).add(b.fromBufferAttribute(normal, k)).add(c.fromBufferAttribute(normal, l));
        minFacing = Math.min(minFacing, face.dot(orientation.normalize()));
      }
      expect(minFacing).toBeGreaterThan(0);
    }

    for (const side of ["L", "R"] as const) bones[PART_INDEX[`lowerArm${side}`]].position.y *= ARM_SCALE;
    for (const [forward, straw] of [[false, false], [true, false], [false, true], [true, true]]) {
      for (let step = 0; step <= 60; step++) {
        const angle = step * Math.PI / 60;
        for (const side of ["L", "R"] as const) {
          const sign = side === "L" ? 1 : -1;
          bones[PART_INDEX[`upperArm${side}`]].rotation.set(forward ? -angle : 0, 0, forward ? 0 : sign * angle);
          bones[PART_INDEX[`lowerArm${side}`]].rotation.x = -0.45 * Math.sin(angle);
        }
        arms.update(straw);
        if (step === 60) {
          // The brim correction may guide the elbow, never the grip (accounting for chest bind-space TORSO_SCALE).
          const tip = a.fromBufferAttribute(position, position.count - 1);
          expect(tip.x).toBeCloseTo(-0.36, 5);
          expect(tip.y).toBeCloseTo(1.6 + ARM_LENGTH / TORSO_SCALE, 5);
          expect(tip.z).toBeCloseTo(0, 5);
        }
        checkSurface();
      }
    }

    // Two poses from climbing a ledge. The first folds the elbow almost
    // completely, the second leaves little room for a wrist after correction.
    for (const [upper, lower] of [
      [[0, -0.53, -0.87], [0.17, 0.38, 0.91]],
      [[-0.45, 0.14, -0.87], [0.8, -0.39, 0.45]],
    ]) {
      for (const side of ["L", "R"] as const) {
        const sign = side === "L" ? 1 : -1;
        const axis = ([x, y, z]: number[]) => new T.Vector3(sign * x, y, z).normalize();
        const rotation = bones[PART_INDEX[`upperArm${side}`]].quaternion.setFromUnitVectors(down, axis(upper));
        const local = axis(lower).applyQuaternion(rotation.clone().invert());
        bones[PART_INDEX[`lowerArm${side}`]].quaternion.setFromUnitVectors(down, local);
      }
      arms.update(true);
      checkSurface();
    }
  } finally {
    arms.geometry.dispose();
    for (const nose of mesh.noses) nose.dispose();
  }
});
