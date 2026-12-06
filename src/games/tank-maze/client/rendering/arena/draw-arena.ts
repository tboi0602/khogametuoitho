import type { Maze } from "../../../logic/types";
import { assetVersion, drawWallTexture } from "../assets";
const arenaCache = new WeakMap<CanvasRenderingContext2D, { key: string; canvas: HTMLCanvasElement }>();

export function drawFloor(context: CanvasRenderingContext2D, maze: Maze) {
  // Lightweight vector floor: no large bitmap, so the arena stays crisp and
  // inexpensive to cache while still having enough contrast behind sprites.
  context.fillStyle = "#dfe5e1";
  context.fillRect(0, 0, maze.width, maze.height);
  context.save();
  context.strokeStyle = "#cbd4ce";
  context.globalAlpha = .34;
  context.lineWidth = 1;
  const grid = Math.max(24, Math.round(maze.cellSize / 2));
  for (let x = grid; x < maze.width; x += grid) { context.beginPath(); context.moveTo(x + .5, 0); context.lineTo(x + .5, maze.height); context.stroke(); }
  for (let y = grid; y < maze.height; y += grid) { context.beginPath(); context.moveTo(0, y + .5); context.lineTo(maze.width, y + .5); context.stroke(); }
  context.restore();
  context.beginPath(); context.rect(0, 0, maze.width, maze.height); context.clip();
}

export function drawWalls(context: CanvasRenderingContext2D, maze: Maze) {
  for (const wall of maze.walls) {
    drawWallTexture(context, wall.x, wall.y, wall.width, wall.height);
  }
}

export function drawStaticArena(context: CanvasRenderingContext2D, maze: Maze) {
  const key = `${maze.seed}:${maze.width}:${maze.height}:${maze.walls.length}:${assetVersion}`;
  let cached = arenaCache.get(context);
  if (!cached || cached.key !== key) {
    const canvas = document.createElement("canvas");
    canvas.width = maze.width; canvas.height = maze.height;
    const offscreen = canvas.getContext("2d");
    if (!offscreen) return;
    drawFloor(offscreen, maze); drawWalls(offscreen, maze);
    cached = { key, canvas }; arenaCache.set(context, cached);
  }
  context.drawImage(cached.canvas, 0, 0);
}
