import type { TankMazeView } from "../../../logic/types";
import { tankIdentity } from "../characters/tank/identity";
import type { Effects } from "./state";

export function drawTrails(context: CanvasRenderingContext2D, view: TankMazeView, fx: Effects, dt: number, animate: boolean) {
  fx.smoke = fx.smoke.filter((particle) => particle.age < .7).slice(-100);
  for (const particle of fx.smoke) {
    particle.age += dt;
    particle.x += particle.drift * dt;
    particle.y -= dt * 10;
    context.fillStyle = `rgba(90, 96, 104, ${Math.max(0, .28 * (1 - particle.age / .7))})`;
    context.beginPath(); context.arc(particle.x, particle.y, particle.size + particle.age * 11, 0, Math.PI * 2); context.fill();
  }

  for (const bullet of view.bullets) {
    if (bullet.kind !== "homing") continue;
    const trail = fx.missileTrails.get(bullet.id) ?? [];
    const last = trail.at(-1);
    if (animate && (!last || Math.hypot(last.x - bullet.x, last.y - bullet.y) > 4)) {
      trail.push({ x: bullet.x, y: bullet.y, age: 0, color: bullet.targetSeat === undefined ? "#666" : tankIdentity(bullet.targetSeat).color });
    }
    fx.missileTrails.set(bullet.id, trail.slice(-25));
  }
  for (const [id, trail] of fx.missileTrails) {
    const remaining = trail.filter((puff) => puff.age < .65);
    for (const puff of remaining) {
      puff.age += dt;
      context.save(); context.globalAlpha = Math.max(0, .35 * (1 - puff.age / .65));
      context.fillStyle = puff.color;
      context.beginPath(); context.arc(puff.x, puff.y, 2 + puff.age * 7, 0, Math.PI * 2); context.fill(); context.restore();
    }
    if (remaining.length) fx.missileTrails.set(id, remaining);
    else fx.missileTrails.delete(id);
  }
}
