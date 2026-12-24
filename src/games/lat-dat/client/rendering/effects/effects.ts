import * as T from "three";
import type { Level } from "../../../logic/levels/cloud-isle";
import type { View } from "../../../logic/rules";
import { particlePool } from "./particles";
import { landingDust } from "./dust";
import { gripRings } from "./grip";
import { checkpointBurst } from "./checkpoint-burst";

/**
 * Feedback-only effects, derived from the drawn view; they never touch gameplay state.
 * Owns one particle pool shared by dust and confetti, and the grip rings.
 */
export function buildEffects(level: Level) {
  const group = new T.Group();
  const pool = particlePool(320);
  const dust = landingDust(pool);
  const grips = gripRings();
  const burst = checkpointBurst(pool, level);
  group.add(pool.points, grips.mesh);
  let time = 0;
  return {
    group,
    setScale: pool.setScale,
    update(view: View | null, dt: number, camera: T.Camera, selfId: string) {
      time += dt;
      if (view) {
        dust.update(view.racers, dt);
        grips.update(view.racers, time, camera);
        burst.update(view.racers.find(r=>r.id===selfId)?.flag ?? view.checkpoint);
      }
      pool.update(dt);
    },
    dispose() {
      pool.dispose();
      grips.dispose();
    },
  };
}
