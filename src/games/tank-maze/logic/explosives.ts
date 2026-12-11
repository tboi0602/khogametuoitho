import { circleHitsWall, seededRandom } from "./maze";
import type { TankMazeState, WeaponKind } from "./types";

export function explode(state: TankMazeState, ownerId: string, x: number, y: number, fragments = true, speedScaleOrSource: number | WeaponKind = 1, sourceWeapon: WeaponKind = "frag") {
  const speedScale = typeof speedScaleOrSource === "number" ? speedScaleOrSource : 1;
  if (typeof speedScaleOrSource === "string") sourceWeapon = speedScaleOrSource;
  state.blasts.push({ id: state.nextBulletId++, ownerId, x, y, age: 0, fragments });
  if (!fragments) return;
  const random = seededRandom(state.settings.seed + state.round * 7919 + state.nextBulletId * 101);
  const fragmentCount = sourceWeapon === "mine" ? 48 : 24;
  for (let index = 0; index < fragmentCount; index += 1) {
    const angle = random() * Math.PI * 2;
    const speed = 140 + random() ** 1.4 * 240;
    let px = x + Math.cos(angle) * 7;
    let py = y + Math.sin(angle) * 7;
    // Explosions close to a wall must still emit every shard toward that wall.
    if (circleHitsWall(px, py, 2, state.maze.walls)) { px = x; py = y; }
    state.bullets.push({ id: state.nextBulletId++, ownerId, x: px, y: py, vx: Math.cos(angle) * speed * speedScale, vy: Math.sin(angle) * speed * speedScale, age: 0, kind: "frag", sourceWeapon, fragment: true, speedScale });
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
        explode(state, mine.ownerId, mine.x, mine.y, true, "mine");
        exploded.add(mine.id);
      }
    }
  }
  state.mines = state.mines.filter((mine) => !exploded.has(mine.id));
}
