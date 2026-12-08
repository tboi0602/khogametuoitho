import { circleHitsWall } from "./maze";
import type { Bullet, Tank, TankMazeState } from "./types";

const MISSILE_RADIUS = 4;
const LOOK_AHEAD = 96;
const SAMPLE_STEP = 4;
const PATH_CELL = 18;
/** Acquisition range for a missile. It deliberately does not scan the whole map. */
export const HOMING_TARGET_RADIUS = 300;

function angleDelta(from: number, to: number) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

function clearSegment(state: TankMazeState, x: number, y: number, angle: number, distance: number) {
  for (let travelled = SAMPLE_STEP; travelled <= distance; travelled += SAMPLE_STEP) {
    if (circleHitsWall(x + Math.cos(angle) * travelled, y + Math.sin(angle) * travelled, MISSILE_RADIUS, state.maze.walls)) return false;
  }
  return true;
}

function visible(state: TankMazeState, bullet: Bullet, tank: Tank) {
  const distance = Math.hypot(tank.x - bullet.x, tank.y - bullet.y);
  return clearSegment(state, bullet.x, bullet.y, Math.atan2(tank.y - bullet.y, tank.x - bullet.x), distance);
}

type GridNode = { x: number; y: number; g: number; f: number; parent?: GridNode };

function pathToTarget(state: TankMazeState, bullet: Bullet, target: Tank): Array<{ x: number; y: number }> {
  const cols = Math.ceil(state.maze.width / PATH_CELL);
  const rows = Math.ceil(state.maze.height / PATH_CELL);
  const toCell = (x: number, y: number) => ({ x: Math.max(0, Math.min(cols - 1, Math.floor(x / PATH_CELL))), y: Math.max(0, Math.min(rows - 1, Math.floor(y / PATH_CELL))) });
  const key = (x: number, y: number) => `${x},${y}`;
  const blocked = (x: number, y: number) => circleHitsWall((x + .5) * PATH_CELL, (y + .5) * PATH_CELL, MISSILE_RADIUS + 3, state.maze.walls);
  const start = toCell(bullet.x, bullet.y);
  const goal = toCell(target.x, target.y);
  const nearestFree = (cell: { x: number; y: number }) => {
    if (!blocked(cell.x, cell.y)) return cell;
    for (let radius = 1; radius < Math.max(cols, rows); radius += 1) {
      const candidates: Array<{ x: number; y: number }> = [];
      for (let dx = -radius; dx <= radius; dx += 1) for (let dy = -radius; dy <= radius; dy += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
        const x = cell.x + dx; const y = cell.y + dy;
        if (x >= 0 && y >= 0 && x < cols && y < rows && !blocked(x, y)) candidates.push({ x, y });
      }
      if (candidates.length) return candidates.sort((a, b) => Math.hypot(a.x - cell.x, a.y - cell.y) - Math.hypot(b.x - cell.x, b.y - cell.y))[0];
    }
    return cell;
  };
  const safeStart = nearestFree(start);
  const safeGoal = nearestFree(goal);
  const open: GridNode[] = [];
  const visited = new Map<string, GridNode>();
  const startNode: GridNode = { x: safeStart.x, y: safeStart.y, g: 0, f: 0 };
  open.push(startNode); visited.set(key(safeStart.x, safeStart.y), startNode);
  const neighbors = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
  while (open.length) {
    open.sort((a, b) => a.f - b.f);
    const current = open.shift()!;
    if (current.x === safeGoal.x && current.y === safeGoal.y) {
      const result: Array<{ x: number; y: number }> = [];
      for (let node: GridNode | undefined = current; node; node = node.parent) result.push({ x: (node.x + .5) * PATH_CELL, y: (node.y + .5) * PATH_CELL });
      return result.reverse();
    }
    for (const [dx, dy] of neighbors) {
      const x = current.x + dx; const y = current.y + dy;
      if (x < 0 || y < 0 || x >= cols || y >= rows || blocked(x, y)) continue;
      // Do not cut diagonally through a wall corner.
      // A missile can be touching the inflated wall cell after a collision;
      // allow the first diagonal escape from that cell instead of trapping it.
      if (dx && dy && !blocked(current.x, current.y) && (blocked(current.x + dx, current.y) || blocked(current.x, current.y + dy))) continue;
      const cost = dx && dy ? 1.414 : 1;
      const g = current.g + cost;
      const id = key(x, y); const known = visited.get(id);
      if (known && known.g <= g) continue;
      const node: GridNode = { x, y, g, f: g + Math.hypot(safeGoal.x - x, safeGoal.y - y), parent: current };
      visited.set(id, node); open.push(node);
    }
  }
  return [];
}

// Select only opponents. The old implementation could select the firing tank.
export function homingTarget(state: TankMazeState, bullet: Bullet) {
  const candidates = state.tanks
    .filter((tank) => tank.alive && (tank.playerId !== bullet.ownerId || (bullet.homingBounced === true && bullet.age > .35)))
    .map((tank) => ({ tank, distance: Math.hypot(tank.x - bullet.x, tank.y - bullet.y), visible: visible(state, bullet, tank) }))
    .filter(({ distance }) => distance <= HOMING_TARGET_RADIUS);
  candidates.sort((a, b) => {
    // The closest tank wins, including the shooter after the launch grace
    // period. Visibility is only a tie-breaker; walls are handled by A*.
    return a.distance - b.distance || Number(b.visible) - Number(a.visible);
  });
  return candidates[0]?.tank;
}

/** Choose a heading that can travel through the maze and then close on the target. */
export function homingAngle(state: TankMazeState, bullet: Bullet, target: Tank) {
  const current = Math.atan2(bullet.vy, bullet.vx);
  const direct = Math.atan2(target.y - bullet.y, target.x - bullet.x);
  if (visible(state, bullet, target)) return direct;
  const path = pathToTarget(state, bullet, target);
  if (path.length > 1) {
    // Skip the current cell and aim at the next safe waypoint. Replanning every
    // frame lets the missile recover when the target moves or a corridor closes.
    const waypoint = path[Math.min(2, path.length - 1)];
    return Math.atan2(waypoint.y - bullet.y, waypoint.x - bullet.x);
  }

  const offsets = [0, .16, -.16, .32, -.32, .5, -.5, .7, -.7, .92, -.92, 1.15, -1.15, 1.4, -1.4, 1.7, -1.7, 2.1, -2.1, Math.PI];
  let best = current;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const base of [current, direct]) {
    for (const offset of offsets) {
      const angle = base + offset;
      const safe = clearSegment(state, bullet.x, bullet.y, angle, LOOK_AHEAD);
      const projectedX = bullet.x + Math.cos(angle) * LOOK_AHEAD;
      const projectedY = bullet.y + Math.sin(angle) * LOOK_AHEAD;
      const remaining = Math.hypot(target.x - projectedX, target.y - projectedY);
      const turnCost = Math.abs(angleDelta(current, angle)) * 22;
      const targetCost = Math.abs(angleDelta(direct, angle)) * 4;
      const visibilityBonus = clearSegment(state, projectedX, projectedY, Math.atan2(target.y - projectedY, target.x - projectedX), remaining) ? -80 : 0;
      const score = remaining + turnCost + targetCost + visibilityBonus + (safe ? 0 : 2400);
      if (score < bestScore) { bestScore = score; best = angle; }
    }
  }
  return best;
}

export function steerHoming(state: TankMazeState, bullet: Bullet, target: Tank, dt: number, speed = 135, maxTurn = 3.2, snapToEscape = false) {
  const current = Math.atan2(bullet.vy, bullet.vx);
  let desired = homingAngle(state, bullet, target);
  if (snapToEscape && !clearSegment(state, bullet.x, bullet.y, desired, 32)) {
    // The missile may still be touching the wall after the collision test.
    // Pick the closest heading that is actually clear for the next few frames,
    // instead of repeatedly re-aiming through the same wall face.
    const candidates = Array.from({ length: 24 }, (_, index) => current + (index * Math.PI * 2) / 24);
    const safe = candidates.filter((angle) => clearSegment(state, bullet.x, bullet.y, angle, 40));
    desired = safe.sort((a, b) => Math.abs(angleDelta(a, current)) - Math.abs(angleDelta(b, current)))[0] ?? current + Math.PI / 2;
  }
  const delta = angleDelta(current, desired);
  const turn = snapToEscape ? delta : Math.max(-dt * maxTurn, Math.min(dt * maxTurn, delta));
  const angle = current + turn;
  bullet.vx = Math.cos(angle) * speed;
  bullet.vy = Math.sin(angle) * speed;
}
