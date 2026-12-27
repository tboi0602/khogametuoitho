import { rotate, v3 } from "../math";
import type { Ragdoll } from "./body";
import type { Pilot } from "./pilot";

export type Recovery = {
  phase: "walk" | "stumble" | "fallen" | "rising";
  elapsed: number;
  lastX: number;
  lastZ: number;
  lean: number;
};
export const ready = (): Recovery => ({ phase: "walk", elapsed: 0, lastX: 0, lastZ: 0, lean: 0 });

/** Return the muscle strength after a hit. The timer only runs on stable support. */
export function recover(doll: Ragdoll, pilot: Pilot, dt: number) {
  const s = pilot.recovery;
  const chest = doll.part("chest");
  const v = doll.part("pelvis").linvel();
  const spin = chest.angvel();
  const up = rotate(chest.rotation(), v3(0, 1, 0)).y;
  const dx = v.x - s.lastX,
    dz = v.z - s.lastZ;
  s.lastX = v.x;
  s.lastZ = v.z;
  const kick = Math.hypot(dx, dz);
  const lateral = dx * Math.cos(pilot.facing) - dz * Math.sin(pilot.facing);
  s.lean += (Math.max(-0.14, Math.min(0.14, (-lateral * 0.014) / dt)) - s.lean) * Math.min(1, dt * 9);
  if (!pilot.grounded || pilot.grips.L || pilot.grips.R) {
    s.phase = "walk";
    s.elapsed = 0;
    return 1;
  }
  // Hip and chest can kick in opposite directions on impact. Keep that
  // knockdown even when their centre of mass barely moves. A lean by
  // itself (braking, stepping off a ledge, or turning) is recoverable.
  const stumbleTilt = pilot.input.crouch ? 0.55 : 0.71;
  if (kick > 4.7) {
    s.phase = "fallen";
    s.elapsed = 0;
  } else if (s.phase === "walk" && (kick > 1.65 || up < stumbleTilt)) {
    s.phase = "stumble";
    s.elapsed = 0;
  }
  s.elapsed += dt;
  if (s.phase === "stumble") {
    if (s.elapsed > 0.18) s.phase = "walk";
    return 0.86;
  }
  if (s.phase === "fallen") {
    if (Math.abs(v.y) > 1.5 || Math.hypot(spin.x, spin.y, spin.z) > 3) s.elapsed = 0;
    if (s.elapsed >= 0.15) {
      s.phase = "rising";
      s.elapsed = 0;
    }
    return 0.09;
  }
  if (s.phase === "rising") {
    if (s.elapsed >= 0.55 && up > 0.96) s.phase = "walk";
    return Math.min(1, 0.24 + s.elapsed * 1.6);
  }
  return 1;
}
