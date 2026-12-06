import { circleHitsWall } from "./maze";
import type { Bullet, TankMazeState } from "./types";

// Prefer an exposed target over a closer tank hidden behind a wall.
export function homingTarget(state: TankMazeState, bullet: Bullet) {
  const candidates = state.tanks.filter((tank) => tank.alive).map((tank) => {
    const distance = Math.hypot(tank.x - bullet.x, tank.y - bullet.y);
    const steps = Math.max(1, Math.ceil(distance / 4));
    let blocked = false;
    for (let i = 1; i < steps; i++) {
      if (circleHitsWall(bullet.x + (tank.x - bullet.x) * i / steps, bullet.y + (tank.y - bullet.y) * i / steps, 4, state.maze.walls)) { blocked = true; break; }
    }
    return { tank, distance, blocked };
  });
  candidates.sort((a, b) => Number(a.blocked) - Number(b.blocked) || a.distance - b.distance);
  return candidates[0]?.tank;
}
