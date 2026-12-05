import { circleHitsWall } from "./maze";
import type { Maze, Tank } from "./types";

export const BARREL_LENGTH = 23;

export function barrelClear(maze: Maze, x: number, y: number, angle: number, radius = 3.5) {
  // Check the entire barrel, including thin walls between the hull and muzzle.
  for (let distance = 0; distance <= BARREL_LENGTH; distance += 1) {
    if (circleHitsWall(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, radius, maze.walls)) return false;
  }
  return true;
}

export function tankFits(maze: Maze, x: number, y: number, angle: number) {
  return !circleHitsWall(x, y, 13, maze.walls) && barrelClear(maze, x, y, angle);
}

export function muzzlePosition(tank: Tank, maze: Maze, radius: number) {
  if (!barrelClear(maze, tank.x, tank.y, tank.angle, radius)) return null;
  return { x: tank.x + Math.cos(tank.angle) * BARREL_LENGTH, y: tank.y + Math.sin(tank.angle) * BARREL_LENGTH };
}
