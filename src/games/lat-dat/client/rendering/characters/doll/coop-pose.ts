import type { Object3D } from "three";
import { JOINTS, PARTS, PART_INDEX, type PartName } from "../../../../logic/ragdoll/anatomy";
import { coopPlaces, DROP_TIME } from "../../../../logic/solo/maps/orchard-coop";

const hip = JOINTS.find(([name]) => name === "thighL")![2][1];
const knee = JOINTS.find(([name]) => name === "shinL")![2][1];
const shoulder = JOINTS.find(([name]) => name === "upperArmL")![2][1];

// The host only needs to send the occupied slot and capture time. End in the exact
// standing pose used by createRagdoll, with a small knee bend to cushion the landing.
export function coopPose(parts: Object3D[], slot: number, elapsed: number) {
  const [x, , z] = coopPlaces[slot];
  const t = Math.max(0, Math.min(1, elapsed / DROP_TIME));
  const fall = Math.min(1, t / 0.67);
  const landing = Math.max(0, (t - 0.67) / 0.33);
  const bend = Math.sin(Math.PI * landing) * 0.52;
  const feet = 0.05 + 0.79 * (1 - fall * fall);
  const body = feet - hip * (1 - Math.cos(bend));
  const reach = 0.32 * (1 - landing) + 0.15 * Math.sin(Math.PI * fall);
  PARTS.forEach(({ at }, i) => {
    parts[i].position.set(x + at[0], body + at[1], z + at[2]);
    parts[i].quaternion.identity();
  });
  for (const side of ["L", "R"] as const) {
    for (const section of ["upperArm", "lowerArm"] as const) {
      const arm = parts[PART_INDEX[(section + side) as PartName]];
      const span = body + shoulder - arm.position.y;
      const angle = side === "L" ? reach : -reach;
      arm.rotation.z = angle;
      arm.position.x += span * Math.sin(angle);
      arm.position.y += span * (1 - Math.cos(angle));
    }
    const thigh = parts[PART_INDEX[`thigh${side}`]], shin = parts[PART_INDEX[`shin${side}`]];
    const upper = body + hip - thigh.position.y;
    const lower = shin.position.y - body;
    thigh.rotation.x = -bend;
    thigh.position.setY(body + hip - upper * Math.cos(bend)).setZ(z + upper * Math.sin(bend));
    shin.rotation.x = bend;
    shin.position.setY(feet + lower * Math.cos(bend)).setZ(z + (hip - knee - (knee - lower)) * Math.sin(bend));
  }
  parts[PART_INDEX.head].rotation.x = bend * 0.38;
}
