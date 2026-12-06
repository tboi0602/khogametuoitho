import type { Maze, Tank, Vec2 } from "./types";
import { muzzlePosition } from "./physics";

export const LASER_RANGE = 700 * 2 / 3;
export const LASER_FLASH_SECONDS = .18;
export const DEATH_RAY_FLASH_SECONDS = .4;

export function traceDeathRay(shooter: Tank, maze: Maze, tanks: readonly Tank[]) {
  const dx = Math.cos(shooter.angle);
  const dy = Math.sin(shooter.angle);
  const origin = { x: shooter.x + dx * 23, y: shooter.y + dy * 23 };
  const border = 5;
  const distance = Math.max(0, Math.min(
    dx > 1e-8 ? (maze.width - border - origin.x) / dx : dx < -1e-8 ? (border - origin.x) / dx : Infinity,
    dy > 1e-8 ? (maze.height - border - origin.y) / dy : dy < -1e-8 ? (border - origin.y) / dy : Infinity,
  ));
  const end = { x: origin.x + dx * distance, y: origin.y + dy * distance };
  const hitPlayerIds = tanks.filter((tank) => {
    if (!tank.alive || tank.playerId === shooter.playerId) return false;
    const along = (tank.x - origin.x) * dx + (tank.y - origin.y) * dy;
    const across = Math.abs((tank.x - origin.x) * dy - (tank.y - origin.y) * dx);
    return along >= 0 && along <= distance && across <= 19;
  }).map((tank) => tank.playerId);
  return { points: [origin, end], hitPlayerIds };
}

// Shared by the aim guide and the actual shot, so ricochets use identical geometry.
export function traceLaser(shooter: Tank, maze: Maze, tanks: readonly Tank[]) {
  const muzzle = muzzlePosition(shooter, maze, 2);
  if (!muzzle) return { points: [{ x: shooter.x, y: shooter.y }], hitPlayerId: null };
  let dx = Math.cos(shooter.angle);
  let dy = Math.sin(shooter.angle);
  let x = muzzle.x;
  let y = muzzle.y;
  let remaining = LASER_RANGE;
  const points: Vec2[] = [{ x, y }];
  for (let bounce = 0; bounce <= 12 && remaining > .01; bounce += 1) {
    let distance = remaining;
    let reflectX = false;
    let reflectY = false;
    let hitPlayerId: string | null = null;
    for (const wall of maze.walls) {
      const face = (t: number, vertical: boolean) => {
        if (t < .0001 || t > distance + .00001) return;
        const along = vertical ? y + dy * t : x + dx * t;
        const start = vertical ? wall.y : wall.x;
        const end = start + (vertical ? wall.height : wall.width);
        if (along < start - .00001 || along > end + .00001) return;
        if (t < distance - .00001) { reflectX = false; reflectY = false; }
        distance = t;
        if (vertical) reflectX = true; else reflectY = true;
      };
      if (Math.abs(dx) > 1e-8) { face((wall.x - x) / dx, true); face((wall.x + wall.width - x) / dx, true); }
      if (Math.abs(dy) > 1e-8) { face((wall.y - y) / dy, false); face((wall.y + wall.height - y) / dy, false); }
    }
    for (const tank of tanks) {
      if (!tank.alive) continue;
      const ox = x - tank.x;
      const oy = y - tank.y;
      const projection = ox * dx + oy * dy;
      const discriminant = projection * projection - (ox * ox + oy * oy - 15 * 15);
      if (discriminant < 0) continue;
      const t = -projection - Math.sqrt(discriminant);
      if (t >= 0 && t < distance) { distance = t; hitPlayerId = tank.playerId; }
    }
    x += dx * distance; y += dy * distance;
    points.push({ x, y });
    remaining -= distance;
    if (hitPlayerId) return { points, hitPlayerId };
    if (!reflectX && !reflectY) break;
    if (reflectX) dx *= -1;
    if (reflectY) dy *= -1;
    x += dx * .001; y += dy * .001;
    remaining -= .001;
  }
  return { points, hitPlayerId: null };
}
