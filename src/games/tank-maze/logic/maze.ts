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

// The seed is shared with the other player; each match and round gets a new one.
export function createMaze(seed: number, columns?: number, rows?: number, cellSize = 80, spawnCount = 3): Maze {
  const random = seededRandom(seed);
  // Bigger rooms need more cells so every tank gets its own spawn room.
  const min = Math.max(4, Math.ceil(Math.sqrt(spawnCount * 3)));
  // The arena is deliberately landscape so the playable area fills a wide screen.
  // Keep explicit dimensions for physics/tools tests, but generated matches use
  // more columns than rows while still scaling with the number of players.
  const cols = columns ?? Math.min(10, min + 2 + Math.floor(random() * Math.max(1, 9 - min)));
  const rowCount = rows ?? Math.min(cols - 1, min + Math.floor(random() * Math.max(1, cols - min)));
  const width = cols * cellSize;
  const height = rowCount * cellSize;
  const thickness = 5;
  const walls: Rect[] = [
    { x: 0, y: 0, width, height: thickness },
    { x: 0, y: height - thickness, width, height: thickness },
    { x: 0, y: 0, width: thickness, height },
    { x: width - thickness, y: 0, width: thickness, height },
  ];

  // Build connected rooms first, then open extra routes for ricochet battles.
  const visited = new Set<number>([0]);
  const passages = new Set<string>();
  const edge = (a: number, b: number) => `${Math.min(a, b)}:${Math.max(a, b)}`;
  const stack = [0];
  while (stack.length) {
    const current = stack[stack.length - 1];
    const x = current % cols;
    const y = Math.floor(current / cols);
    const neighbors = [
      ...(x > 0 ? [current - 1] : []), ...(x < cols - 1 ? [current + 1] : []),
      ...(y > 0 ? [current - cols] : []), ...(y < rowCount - 1 ? [current + cols] : []),
    ].filter((next) => !visited.has(next));
    if (!neighbors.length) { stack.pop(); continue; }
    const next = neighbors[Math.floor(random() * neighbors.length)];
    passages.add(edge(current, next));
    visited.add(next);
    stack.push(next);
  }
  const cellWidth = width / cols;
  const cellHeight = height / rowCount;
  for (let y = 0; y < rowCount; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const current = y * cols + x;
      if (x < cols - 1 && !passages.has(edge(current, current + 1)) && random() > .18) {
        walls.push({ x: (x + 1) * cellWidth - thickness / 2, y: y * cellHeight - thickness / 2, width: thickness, height: cellHeight + thickness });
      }
      if (y < rowCount - 1 && !passages.has(edge(current, current + cols)) && random() > .18) {
        walls.push({ x: x * cellWidth - thickness / 2, y: (y + 1) * cellHeight - thickness / 2, width: cellWidth + thickness, height: thickness });
      }
    }
  }

  const cells = Array.from({ length: cols * rowCount }, (_, index) => ({
    x: (index % cols + .5) * cellSize,
    y: (Math.floor(index / cols) + .5) * cellSize,
    angle: random() * Math.PI * 2,
  }));
  const spawns = [cells.splice(Math.floor(random() * cells.length), 1)[0]];
  while (spawns.length < spawnCount) {
    // Pick a distant free room for each tank without fixing it to a corner.
    cells.sort((a, b) => Math.min(...spawns.map((p) => Math.hypot(b.x - p.x, b.y - p.y))) - Math.min(...spawns.map((p) => Math.hypot(a.x - p.x, a.y - p.y))));
    const choice = Math.floor(random() * Math.max(1, Math.floor(cells.length / 5)));
    spawns.push(cells.splice(choice, 1)[0]);
  }
  return { seed, width, height, cellSize, walls, spawns };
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
