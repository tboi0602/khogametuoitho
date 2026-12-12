import type { Projectile } from "../../../logic/model";
import { kitFor } from "../../../logic/weapon-kit";

export function drawProjectiles(ctx: CanvasRenderingContext2D, projectiles: readonly Projectile[]) {
  ctx.save();
  for (const bullet of projectiles) {
    const color = kitFor(bullet.weapon).tint;
    const angle = Math.atan2(bullet.vy, bullet.vx);
    const size = bullet.radius;
    ctx.save();
    ctx.translate(bullet.x, bullet.y);
    ctx.rotate(angle);
    ctx.shadowColor = color;
    ctx.shadowBlur = size * 2;
    const trail = bullet.weapon === "rocket" ? 35 : 24;
    ctx.fillStyle = color + "7d";
    ctx.fillRect(-trail, -size / 3, trail, size * 2 / 3);
    ctx.fillStyle = color + "b6";
    ctx.fillRect(-trail * 0.65, -size * 0.56, trail * 0.65, size * 1.12);
    ctx.fillStyle = color;
    ctx.fillRect(-size, -size * 0.70, size * 2, size * 1.4);
    ctx.fillStyle = "#fff8df";
    ctx.fillRect(0, -size * 0.36, size * 0.74, size * 0.72);
    ctx.restore();
  }
  ctx.restore();
}
