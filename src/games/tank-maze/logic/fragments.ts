import { circleHitsWall } from "./maze";
import type { Bullet, Maze, Tank } from "./types";

// Keep velocity while embedded so the shard resumes in its original direction.
export function stepFragment(bullet: Bullet, maze: Maze, tanks: readonly Tank[], dt: number) {
  if ((bullet.fragmentWallDelay ?? 0) > 0) {
    bullet.fragmentWallDelay = Math.max(0, bullet.fragmentWallDelay! - dt);
    bullet.stopped = bullet.fragmentWallDelay > 0;
    if (bullet.stopped) return;
  }
  // Never decay below cruising speed: every surviving shard can cross the map.
  const speed = Math.hypot(bullet.vx, bullet.vy);
  const drag = speed > 0 ? Math.max(140, speed * Math.exp(-.04 * dt)) / speed : 1;
  bullet.vx *= drag; bullet.vy *= drag;
  const steps = Math.max(1, Math.ceil(Math.hypot(bullet.vx, bullet.vy) * dt / 3));
  for (let i = 0; i < steps; i++) {
    const x = bullet.x + bullet.vx * dt / steps;
    const y = bullet.y + bullet.vy * dt / steps;
    const wall = maze.walls.findIndex((wall, index) => !bullet.piercedWalls?.includes(index) && circleHitsWall(x, y, 2, [wall]));
    if (wall >= 0) {
      (bullet.piercedWalls ??= []).push(wall);
      bullet.fragmentWallDelay = .08 + ((bullet.id * 17 + wall * 13) % 9) * .01;
      bullet.stopped = true;
      const impactSpeed = Math.hypot(bullet.vx, bullet.vy);
      const resistance = impactSpeed > 0 ? Math.max(140, impactSpeed * .9) / impactSpeed : 1;
      bullet.vx *= resistance; bullet.vy *= resistance;
      return;
    }
    bullet.x = x; bullet.y = y;
    // The main hit resolver handles damage; stop here to preserve swept hits.
    if (tanks.some((tank) => tank.alive && Math.hypot(tank.x - x, tank.y - y) <= 15)) return;
  }
}
