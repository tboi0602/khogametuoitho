import * as T from "three";
import { PART_INDEX } from "../../../../logic/ragdoll/anatomy";
import { lookDirection } from "../../../../logic/math";
import type { DollModel } from "./body";

const down = new T.Vector3(0, -1, 0);
const target = new T.Quaternion();
const direction = new T.Vector3();

/** Give immediate visual feedback until the authoritative pose arrives. */
export function previewReach(doll: DollModel, look: { yaw: number; pitch: number }, pending: readonly boolean[]) {
  const d = lookDirection(look.yaw, look.pitch);
  target.setFromUnitVectors(down, direction.set(d.x, d.y, d.z));
  for (const [i, side] of (["L", "R"] as const).entries()) {
    if (!pending[i]) continue;
    // Only hint at the start of a reach. A full predicted sweep can cross
    // the chest or a nearby wall before the host resolves the contact.
    doll.parts[PART_INDEX[`upperArm${side}`]].quaternion.rotateTowards(target, 0.06);
    doll.parts[PART_INDEX[`lowerArm${side}`]].quaternion.rotateTowards(target, 0.09);
  }
}
