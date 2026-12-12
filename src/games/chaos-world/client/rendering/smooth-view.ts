import type { World } from "../../logic/model";

export function createSmoothedView() {
  let previous: World | undefined;
  return (next: World, dt: number): World => {
    const old = previous;
    if (!old) {
      previous = next;
      return next;
    }
    const blend = 1 - Math.exp(-30 * dt);
    const interpolate = (a: number, b: number) => a + (b - a) * blend;
    const fighters = next.fighters.map(fighter => {
      const prior = old.fighters.find(candidate => candidate.player.id === fighter.player.id);
      if (!prior || Boolean(prior.hp) !== Boolean(fighter.hp) ||
          Math.hypot(fighter.x - prior.x, fighter.y - prior.y) > 100) return fighter;
      const rotation = fighter.grip.angle - prior.grip.angle;
      const angle = prior.grip.angle + blend * Math.atan2(Math.sin(rotation), Math.cos(rotation));
      return { ...fighter, x: interpolate(prior.x, fighter.x), y: interpolate(prior.y, fighter.y),
        grip: { ...fighter.grip, angle },
        points: fighter.points.map((point, index) => ({
          ...point, x: interpolate(prior.points[index].x, point.x), y: interpolate(prior.points[index].y, point.y),
        })),
      };
    });
    const oldProjectiles = new Map(old.projectiles.map(bullet => [bullet.id, bullet]));
    const projectiles = next.projectiles.map(bullet => {
      const prior = oldProjectiles.get(bullet.id);
      if (!prior || Math.hypot(bullet.x - prior.x, bullet.y - prior.y) > 100) return bullet;
      return { ...bullet, x: interpolate(prior.x, bullet.x), y: interpolate(prior.y, bullet.y) };
    });
    previous = { ...next, fighters, projectiles };
    return previous;
  };
}
