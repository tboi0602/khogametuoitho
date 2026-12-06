import type { TankMazeView } from "../../../logic/types";
import type { Effects } from "./state";

export function drawExplosions(context: CanvasRenderingContext2D, view: TankMazeView, fx: Effects, dt: number) {
  for (const blast of view.blasts ?? []) {
    context.save();
    const progress = blast.age / .6;
    context.globalAlpha = Math.max(0, 1 - progress);
    const radius = blast.radius ?? 36;
    context.fillStyle = blast.nuclear ? "#ef4444" : "#555";
    context.beginPath(); context.arc(blast.x, blast.y, blast.nuclear ? 18 + progress * radius : 8 + progress * 28, 0, Math.PI * 2); context.fill();
    context.strokeStyle = blast.nuclear ? "#fbbf24" : "#999"; context.lineWidth = blast.nuclear ? 4 : 2;
    context.beginPath(); context.arc(blast.x, blast.y, blast.nuclear ? 18 + progress * radius : 8 + progress * 36, 0, Math.PI * 2); context.stroke();
    context.restore();
  }

  for (const blast of fx.explosions) {
    blast.age += dt;
    const progress = Math.min(1, blast.age / .9);
    context.save();
    context.globalAlpha = 1 - progress;
    for (let shard = 0; shard < 16; shard += 1) {
      const angle = shard * Math.PI * 2 / 16;
      const travel = (18 + shard % 4 * 9) * progress;
      context.fillStyle = shard % 3 === 0 ? blast.color : "#444";
      context.save();
      context.translate(blast.x + Math.cos(angle) * travel, blast.y + Math.sin(angle) * travel);
      context.rotate(angle + progress * 4);
      context.fillRect(-2, -2, 4, 4);
      context.restore();
    }
    context.fillStyle = `rgba(80,80,80,${.4 * (1 - progress)})`;
    context.beginPath(); context.arc(blast.x, blast.y, 10 + progress * 25, 0, Math.PI * 2); context.fill();
    context.restore();
  }
  fx.explosions = fx.explosions.filter((blast) => blast.age < .9);
}
