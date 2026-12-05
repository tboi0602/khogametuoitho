import { circleHitsWall } from "./maze";
import type { TankMazeState } from "./types";

export function explode(state: TankMazeState, ownerId: string, x: number, y: number, fragments = true) {
  state.blasts.push({ id: state.nextBulletId++, ownerId, x, y, age: 0 });
  if (!fragments) return;
  for (let index = 0; index < 20; index += 1) {
    const angle = index * Math.PI * 2 / 20;
    const px = x + Math.cos(angle) * 7;
    const py = y + Math.sin(angle) * 7;
    if (circleHitsWall(px, py, 2, state.maze.walls)) continue;
    state.bullets.push({ id: state.nextBulletId++, ownerId, x: px, y: py, vx: Math.cos(angle) * 235, vy: Math.sin(angle) * 235, age: 0, kind: "frag", fragment: true });
  }
}

export function stepMines(state: TankMazeState, dt: number) {
  const exploded = new Set<number>();
  for (const mine of state.mines) {
    mine.age += dt;
    if (mine.age < .8) continue;
    if (!mine.triggeredBy) {
      const tank = state.tanks.find((item) => item.alive && Math.hypot(item.x - mine.x, item.y - mine.y) < 22);
      if (tank) { mine.triggeredBy = tank.playerId; mine.triggerX = tank.x; mine.triggerY = tank.y; }
    } else {
      const tank = state.tanks.find((item) => item.playerId === mine.triggeredBy);
      if (!tank?.alive || Math.hypot(tank.x - mine.triggerX, tank.y - mine.triggerY) > 4) {
        explode(state, mine.ownerId, mine.x, mine.y);
        exploded.add(mine.id);
      }
    }
  }
  state.mines = state.mines.filter((mine) => !exploded.has(mine.id));
}
