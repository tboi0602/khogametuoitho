import type { TankMazeView } from "../logic/types";

export function createSnapshotInterpolator() {
  let previous: TankMazeView | null = null;
  let current: TankMazeView | null = null;
  let receivedAt = 0;
  let interval = 50;
  return {
    push(view: TankMazeView, now: number) {
      const continuous = current?.matchId === view.matchId && current.round === view.round && current.phase === view.phase;
      previous = continuous ? current : null;
      interval = previous ? Math.max(25, Math.min(100, now - receivedAt)) : 50;
      current = view; receivedAt = now;
    },
    sample(now: number): TankMazeView | null {
      if (!current || !previous) return current;
      const alpha = Math.max(0, Math.min(1, (now - receivedAt) / interval));
      const blend = (old: { x: number; y: number }, next: { x: number; y: number }) => ({ x: old.x + (next.x - old.x) * alpha, y: old.y + (next.y - old.y) * alpha });
      return { ...current,
        tanks: current.tanks.map((tank) => {
          const old = previous!.tanks.find((item) => item.playerId === tank.playerId);
          if (!old || !tank.alive || !old.alive || Math.hypot(old.x - tank.x, old.y - tank.y) > 80) return tank;
          const delta = Math.atan2(Math.sin(tank.angle - old.angle), Math.cos(tank.angle - old.angle));
          return { ...tank, ...blend(old, tank), angle: old.angle + delta * alpha };
        }),
        bullets: current.bullets.map((bullet) => {
          const old = previous!.bullets.find((item) => item.id === bullet.id);
          return old && Math.hypot(old.x - bullet.x, old.y - bullet.y) < 80 ? { ...bullet, ...blend(old, bullet) } : bullet;
        }),
      };
    },
    reset() { previous = null; current = null; },
  };
}
