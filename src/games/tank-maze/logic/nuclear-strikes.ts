import { circleHitsWall } from "./maze";
import { NUCLEAR_BLAST_RADIUS, NUCLEAR_CORE_RADIUS } from "./special-weapons";
import type { NuclearStrike, TankMazeState } from "./types";

export const NUCLEAR_DROP_INTERVAL = .55;
export const NUCLEAR_DROP_COUNT = 5;
export const NUCLEAR_STRIKE_DURATION = NUCLEAR_DROP_INTERVAL * NUCLEAR_DROP_COUNT;
function predictTargetPoint(state: TankMazeState, strike: NuclearStrike) {
  const target = state.tanks.find((tank) => tank.playerId === strike.targetId && tank.alive);
  if (!target) return strike.points.at(-1) ?? { x: strike.x, y: strike.y };
  const point = {
    x: Math.max(22, Math.min(state.maze.width - 22, target.x)),
    y: Math.max(22, Math.min(state.maze.height - 22, target.y)),
  };
  return point;
}

function lineOfSight(state: TankMazeState, x1: number, y1: number, x2: number, y2: number) {
  const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 4));
  for (let index = 1; index < steps; index += 1) {
    const progress = index / steps;
    if (circleHitsWall(x1 + (x2 - x1) * progress, y1 + (y2 - y1) * progress, 2, state.maze.walls)) return false;
  }
  return true;
}

function detonate(state: TankMazeState, strike: NuclearStrike, index: number, eliminated: Set<string>) {
  const point = strike.points[index] ?? (() => {
    return predictTargetPoint(state, strike);
  })();
  strike.points[index] = point;
  strike.x = point.x; strike.y = point.y;
  state.blasts.push({ id: state.nextBulletId++, ownerId: strike.ownerId, x: point.x, y: point.y, age: 0, nuclear: true, radius: 34 });
  for (const tank of state.tanks) {
    if (!tank.alive) continue;
    const distance = Math.hypot(tank.x - point.x, tank.y - point.y);
    const core = distance <= NUCLEAR_CORE_RADIUS * .55;
    const outer = distance <= NUCLEAR_BLAST_RADIUS * .45 && lineOfSight(state, point.x, point.y, tank.x, tank.y);
    if (core || outer) eliminated.add(tank.playerId);
  }
}

export function stepNuclearStrikes(state: TankMazeState, dt: number, eliminated: Set<string>) {
  for (const strike of state.nuclearStrikes) {
    const previousAge = strike.age;
    strike.age += dt;
    // Lock each predicted point once. The warning and falling bomb must not
    // follow the target while it is already descending.
    if (strike.dropIndex < NUCLEAR_DROP_COUNT && !strike.points[strike.dropIndex]) {
      strike.points[strike.dropIndex] = predictTargetPoint(state, strike);
      strike.x = strike.points[strike.dropIndex].x;
      strike.y = strike.points[strike.dropIndex].y;
    }
    while (strike.dropIndex < NUCLEAR_DROP_COUNT && previousAge <= strike.nextDrop && strike.age >= strike.nextDrop) {
      detonate(state, strike, strike.dropIndex, eliminated);
      strike.dropIndex += 1;
      strike.nextDrop += NUCLEAR_DROP_INTERVAL;
    }
  }
  state.nuclearStrikes = state.nuclearStrikes.filter((strike) => strike.dropIndex < NUCLEAR_DROP_COUNT || strike.age < NUCLEAR_STRIKE_DURATION);
}
