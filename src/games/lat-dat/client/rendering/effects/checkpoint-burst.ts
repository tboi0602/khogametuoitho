import type { Level } from "../../../logic/levels/cloud-isle";
import type { particlePool } from "./particles";

const CONFETTI = ["#ff8fab", "#ffd166", "#7cc6fe", "#a8e5af", "#c3a6ff", "#ffffff"];

/** Confetti over a checkpoint flag when the group reaches it (flag placement matches `landmarks.ts`). */
export function checkpointBurst(pool: ReturnType<typeof particlePool>, level: Level) {
  let reached: number | null = null;
  return {
    update(checkpoint: number) {
      if (reached !== null && checkpoint !== reached) {
        const cp = level.checkpoints[checkpoint];
        if (cp) {
          const [x, y, z] = [cp.spawn[0] + 2.2, cp.spawn[1] + 2.4, cp.spawn[2] - 0.5];
          for (let i = 0; i < 46; i++) {
            const a = Math.random() * Math.PI * 2, up = 2.5 + Math.random() * 3, out = 1 + Math.random() * 2.2;
            pool.emit({
              x, y, z, vx: Math.cos(a) * out, vy: up, vz: Math.sin(a) * out,
              life: 1.4 + Math.random() * 0.8, size: 0.07 + Math.random() * 0.05, gravity: 5, color: CONFETTI[i % CONFETTI.length],
            });
          }
        }
      }
      // The first view only sets the baseline, so joining late doesn't fire old bursts.
      reached = checkpoint;
    },
  };
}
