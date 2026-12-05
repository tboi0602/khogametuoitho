import type { Maze, Rect } from "./types";

export function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function createMaze(seed: number, columns = 10, rows = 7, cellSize = 40): Maze {
  const random = seededRandom(seed);
  const gridWidth = columns * 2 + 1;
  const gridHeight = rows * 2 + 1;
  const grid = Array.from({ length: gridHeight }, () => Array<boolean>(gridWidth).fill(true));
  const visited = Array.from({ length: rows }, () => Array<boolean>(columns).fill(false));
  const stack = [{ x: 0, y: 0 }];
  visited[0][0] = true;
  grid[1][1] = false;

  while (stack.length) {
    const current = stack[stack.length - 1];
    const options = [
      { x: current.x + 1, y: current.y }, { x: current.x - 1, y: current.y },
      { x: current.x, y: current.y + 1 }, { x: current.x, y: current.y - 1 },
    ].filter(({ x, y }) => x >= 0 && y >= 0 && x < columns && y < rows && !visited[y][x]);

    if (!options.length) { stack.pop(); continue; }
    const next = options[Math.floor(random() * options.length)];
    visited[next.y][next.x] = true;
    grid[next.y * 2 + 1][next.x * 2 + 1] = false;
    grid[current.y + next.y + 1][current.x + next.x + 1] = false;
    stack.push(next);
  }

  // Add a few loops so rounds are less predictable while keeping every passage connected.
  for (let index = 0; index < Math.floor(columns * rows * 0.11); index += 1) {
    const x = 1 + Math.floor(random() * (gridWidth - 2));
    const y = 1 + Math.floor(random() * (gridHeight - 2));
    if ((x + y) % 2 === 1) grid[y][x] = false;
  }

  const walls: Rect[] = [];
  for (let y = 0; y < gridHeight; y += 1) {
    for (let x = 0; x < gridWidth; x += 1) {
      if (grid[y][x]) walls.push({ x: x * cellSize, y: y * cellSize, width: cellSize, height: cellSize });
    }
  }

  return {
    seed,
    width: gridWidth * cellSize,
    height: gridHeight * cellSize,
    cellSize,
    walls,
    spawns: [
      { x: cellSize * 1.5, y: cellSize * 1.5, angle: 0 },
      { x: cellSize * (gridWidth - 1.5), y: cellSize * (gridHeight - 1.5), angle: Math.PI },
    ],
  };
}

export function circleHitsWall(x: number, y: number, radius: number, walls: readonly Rect[]) {
  return walls.some((wall) => {
    const closestX = Math.max(wall.x, Math.min(x, wall.x + wall.width));
    const closestY = Math.max(wall.y, Math.min(y, wall.y + wall.height));
    const dx = x - closestX;
    const dy = y - closestY;
    return dx * dx + dy * dy < radius * radius;
  });
}
