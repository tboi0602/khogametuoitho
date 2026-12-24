import { PART_INDEX } from "../../../logic/ragdoll/anatomy";
import type { RacerView } from "../../../logic/rules";
import { readBody } from "../../../logic/snapshot";
import type { particlePool } from "./particles";

/** A foot coming down faster than this (m/s) kicks up dust when it stops. */
const IMPACT_SPEED = 3.2;
const FEET = [PART_INDEX.shinL, PART_INDEX.shinR];
/** Shin body centre to sole, standing. */
const SOLE = 0.27;

/** Dust puffs where a doll's foot lands hard, read from the drawn pose only. */
export function landingDust(pool: ReturnType<typeof particlePool>) {
  const feet = new Map<string, { y: number[]; vy: number[] }>();
  return {
    update(racers: readonly RacerView[], dt: number) {
      if (dt <= 0) return;
      const seen = new Set<string>();
      for (const racer of racers) {
        seen.add(racer.id);
        let track = feet.get(racer.id);
        FEET.forEach((part, k) => {
          const p = readBody(racer.b, part);
          if (!track) { track = { y: [p.y, p.y], vy: [0, 0] }; feet.set(racer.id, track); }
          const vy = (p.y - track.y[k]) / dt;
          // A big jump in height is a respawn, not a landing.
          if (Math.abs(vy) < 40 && track.vy[k] < -IMPACT_SPEED && vy > -0.6) {
            const strength = Math.min(1, -track.vy[k] / 9);
            const puffs = 5 + Math.round(strength * 7);
            for (let i = 0; i < puffs; i++) {
              const a = (i / puffs) * Math.PI * 2 + Math.random() * 0.5;
              const speed = 0.6 + Math.random() * 1.2 * (0.5 + strength);
              pool.emit({
                x: p.x, y: p.y - SOLE + 0.05, z: p.z, vx: Math.cos(a) * speed, vy: 0.3 + Math.random() * 0.5, vz: Math.sin(a) * speed,
                life: 0.5 + Math.random() * 0.4, size: 0.14 + strength * 0.12, grow: 2.2, gravity: -0.4, color: "#fff6ee",
              });
            }
          }
          track.y[k] = p.y;
          track.vy[k] = vy;
        });
      }
      for (const id of feet.keys()) if (!seen.has(id)) feet.delete(id);
    },
  };
}
