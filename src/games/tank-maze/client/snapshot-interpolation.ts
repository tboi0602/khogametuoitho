import { moveTank } from "../logic/movement";
import type { TankMazeView, TankInput, TankMazeSettings } from "../logic/types";

export function createSnapshotInterpolator() {
  let previous: TankMazeView | null = null;
  let current: TankMazeView | null = null;
  const bullets = new Map<number, TankMazeView["bullets"][number]>();
  const tanks = new Map<string, TankMazeView["tanks"][number]>();
  let receivedAt = 0;
  let interval = 50;
  return {
    push(view: TankMazeView, now: number) {
      const continuous = current?.matchId === view.matchId && current.round === view.round && current.phase === view.phase;
      previous = continuous ? current : null;
      bullets.clear();
      tanks.clear();
      if (previous) {
        for (const bullet of previous.bullets) bullets.set(bullet.id, bullet);
        for (const tank of previous.tanks) tanks.set(tank.playerId, tank);
      }
      interval = previous ? Math.max(25, Math.min(100, now - receivedAt)) : 50;
      current = view; receivedAt = now;
    },
    sample(now: number, playerId?: string, input?: TankInput | null,
      settings?: Pick<TankMazeSettings, "turnSpeed" | "moveSpeed">): TankMazeView | null {
      if (!current || !previous) return current;
      const alpha = Math.max(0, Math.min(1, (now - receivedAt) / interval));
      const authority = current;
      const predict = input && settings && authority.phase === "playing" && now > receivedAt;
      if (alpha >= 1 && !predict) return current;
      const blend = (old: { x: number; y: number }, next: { x: number; y: number }) => ({ x: old.x + (next.x - old.x) * alpha, y: old.y + (next.y - old.y) * alpha });
      return { ...current,
        tanks: current.tanks.map((tank) => {
          if (tank.playerId === playerId && tank.alive && predict) {
            const local = { ...tank };
            // Reconcile from the latest authority every frame. Never extrapolate
            // beyond 80 ms, or predict collisions with other players or scoring.
            let remaining = Math.min(80, now - receivedAt) / 1000;
            while (remaining > 0) {
              const dt = Math.min(remaining, 1 / 60);
              moveTank(local, input, authority.maze, settings, dt);
              remaining -= dt;
            }
            return local;
          }
          if (alpha >= 1) return tank;
          const old = tanks.get(tank.playerId);
          if (!old || !tank.alive || !old.alive || Math.hypot(old.x - tank.x, old.y - tank.y) > 80) return tank;
          const delta = Math.atan2(Math.sin(tank.angle - old.angle), Math.cos(tank.angle - old.angle));
          return { ...tank, ...blend(old, tank), angle: old.angle + delta * alpha };
        }),
        bullets: alpha >= 1 ? current.bullets : current.bullets.map((bullet) => {
          const old = bullets.get(bullet.id);
          return old && Math.hypot(old.x - bullet.x, old.y - bullet.y) < 80 ? { ...bullet, ...blend(old, bullet) } : bullet;
        }),
      };
    },
    reset() { bullets.clear(); tanks.clear(); previous = null; current = null; },
  };
}
