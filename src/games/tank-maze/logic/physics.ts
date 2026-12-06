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
  return hullFits(maze, x, y) && barrelClear(maze, x, y, angle);
}

/** Collision used by driving; barrel clearance remains an aiming constraint. */
export function hullFits(maze: Maze, x: number, y: number) {
  return !circleHitsWall(x, y, 10, maze.walls);
}

export function muzzlePosition(tank: Tank, maze: Maze, radius: number) {
  if (!barrelClear(maze, tank.x, tank.y, tank.angle, radius)) return null;
  return { x: tank.x + Math.cos(tank.angle) * BARREL_LENGTH, y: tank.y + Math.sin(tank.angle) * BARREL_LENGTH };
}
