import * as T from "three";
import { expect, it } from "vitest";
import { hunter } from "./body";

it("holds the rifle one-handed on the right side and swings the free left arm naturally while walking", () => {
  const h = hunter();
  const [bodyMesh, rifleGroup] = h.group.children as [T.Mesh, T.Group];

  // Standing idle
  h.update({ x: 0, z: 0, yaw: 0, pitch: 0, steps: 0 });
  expect(rifleGroup.position.x).toBeGreaterThan(0.17);
  expect(rifleGroup.rotation.y).toBe(0);

  const pos = bodyMesh.geometry.attributes.position;
  const morphs = bodyMesh.geometry.morphAttributes.position;
  expect(morphs?.length).toBeGreaterThanOrEqual(2);
  const morph0 = morphs![0];
  const morph1 = morphs![1];

  // Left arm hangs naturally along -X around z ≈ 0 (never crossing in front to hold the rifle),
  // swings in opposite directions across morph0/morph1, while the right gun arm stays locked.
  let maxLeftArmSwing = 0;
  let maxRightArmSwing = 0;
  let minLeftArmZ = Infinity;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    if (x < -0.155 && y > 0.32 && y < 0.56) {
      minLeftArmZ = Math.min(minLeftArmZ, z);
      const dz0 = morph0.getZ(i);
      const dz1 = morph1.getZ(i);
      // Morph0 swings left arm back (+Z) when left leg steps forward; morph1 swings forward (-Z).
      expect(dz0).toBeGreaterThan(0);
      expect(dz1).toBeLessThan(0);
      maxLeftArmSwing = Math.max(maxLeftArmSwing, Math.abs(dz0));
    }
    if (x > 0.155 && y > 0.35 && y < 0.62) {
      maxRightArmSwing = Math.max(
        maxRightArmSwing,
        Math.abs(morph0.getZ(i)),
        Math.abs(morph1.getZ(i)),
      );
    }
  }
  expect(minLeftArmZ).toBeGreaterThan(-0.12);
  expect(maxLeftArmSwing).toBeGreaterThan(0.08);
  expect(maxRightArmSwing).toBe(0);

  // Walking activates the morph target weights
  h.update({ x: 0, z: 0, yaw: 0, pitch: 0, steps: 0.5 });
  expect(bodyMesh.morphTargetInfluences?.[1]).toBeGreaterThan(0.5);

  // Crouching & prone also keep the rifle straight forward on the right side
  h.update({ x: 0, z: 0, yaw: 0, pitch: 0, crouch: true });
  expect(rifleGroup.position.x).toBeGreaterThan(0.17);
  expect(rifleGroup.rotation.y).toBe(0);

  h.update({ x: 0, z: 0, yaw: 0, pitch: 0, prone: true });
  expect(rifleGroup.position.x).toBeGreaterThan(0.16);
  expect(rifleGroup.rotation.y).toBe(0);

  h.dispose();
});
