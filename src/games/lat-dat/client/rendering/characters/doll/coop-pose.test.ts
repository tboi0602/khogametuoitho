import { Object3D, Vector3 } from "three";
import { expect, it } from "vitest";
import { PART_INDEX, PARTS } from "../../../../logic/ragdoll/anatomy";
import { coopPlaces, DROP_TIME, EAVES } from "../../../../logic/solo/maps/orchard-coop";
import { coopPose } from "./coop-pose";

it("drops under the roof and bends the knees before matching the live standing doll in every slot", () => {
  const parts = PARTS.map(() => new Object3D());
  const hip = parts[PART_INDEX.pelvis];
  for (const [slot, [x, , z]] of coopPlaces.entries()) {
    coopPose(parts, slot, 0);
    expect(parts[PART_INDEX.head].position.y + 0.5).toBeLessThan(EAVES);
    const start = hip.position.y;
    coopPose(parts, slot, DROP_TIME * 0.82);
    expect(start - hip.position.y).toBeGreaterThan(0.7);
    expect(parts[PART_INDEX.thighL].rotation.x).toBeLessThan(-0.3);
    coopPose(parts, slot, DROP_TIME);
    for (const [index, spec] of PARTS.entries()) {
      const expected = new Vector3(...spec.at).add(new Vector3(x, 0.05, z));
      expect(parts[index].position.distanceTo(expected)).toBeLessThan(1e-6);
      expect(parts[index].quaternion.w).toBeCloseTo(1);
    }
  }
});
