import { explode } from "./explosives";
import { eliminate } from "./eliminations";
import { traceLaser } from "./laser";
import { circleHitsWall } from "./maze";
import { muzzlePosition } from "./physics";
import type { Tank, TankInput, TankMazeState } from "./types";

export const NUCLEAR_BLAST_RADIUS = 52;
export const NUCLEAR_CORE_RADIUS = 30;
export const NUCLEAR_FUSE_SECONDS = 1.2;
export const GATLING_BURST_SECONDS = 2.5;

export function endGatlingBurst(tank: Tank, held: boolean) {
  tank.weapon = null;
  tank.ammo = 0;
  tank.gatlingUntilMs = undefined;
  tank.gatlingNeedsRelease = held;
}

export function stepGatlingTrigger(tank: Tank, fire: boolean, pressed: boolean, nowMs: number) {
  if (tank.gatlingNeedsRelease) {
    if (fire) return false;
    tank.gatlingNeedsRelease = false;
  }
  if (tank.weapon !== "gatling") return true;
  if (!fire) {
    if (tank.gatlingUntilMs !== undefined) endGatlingBurst(tank, false);
    return false;
  }
  if (pressed) tank.gatlingUntilMs = nowMs + GATLING_BURST_SECONDS * 1000;
  if (tank.gatlingUntilMs === undefined) return false;
  if (nowMs >= tank.gatlingUntilMs) {
    endGatlingBurst(tank, true);
    return false;
  }
  return true;
}

export function tankLocked(tank: Tank) {
  return tank.weapon === "deathray" && tank.charge > 0;
}

// Returns true when this weapon owns the trigger; normal shells must not fire too.
export function fireSpecial(state: TankMazeState, tank: Tank, input: TankInput, pressed: boolean, dt: number, eliminated: Set<string>) {
  const kind = tank.weapon;
  if (kind === "deathray") {
    // Retired weapon: discard stale snapshots instead of firing through walls.
    tank.weapon = null; tank.ammo = 0; tank.charge = 0;
    return true;
  }
  if (kind === "laser") {
    if (input.fire && tank.cooldown <= 0) {
      if (muzzlePosition(tank, state.maze, 2)) {
        const shot = traceLaser(tank, state.maze, state.tanks);
        state.lasers.push({ id: state.nextBulletId++, ownerId: tank.playerId, points: shot.points, age: 0, kind: "laser" });
        if (shot.hitPlayerId) eliminate(state, eliminated, shot.hitPlayerId, tank.playerId, "laser");
        tank.cooldown = .6;
        if (--tank.ammo <= 0) tank.weapon = null;
      }
    }
    return true;
  }
  if (kind === "mine") {
    if (pressed && tank.cooldown <= 0 && state.mines.length < 24) {
      const x = tank.x - Math.cos(tank.angle) * 24;
      const y = tank.y - Math.sin(tank.angle) * 24;
      if (!circleHitsWall(x, y, 8, state.maze.walls)) {
        state.mines.push({ id: state.nextBulletId++, ownerId: tank.playerId, x, y, age: 0, triggeredBy: null, triggerX: 0, triggerY: 0 });
        tank.cooldown = .3;
        if (--tank.ammo <= 0) tank.weapon = null;
      }
    }
    return true;
  }
  if (kind === "nuclear") {
    if (pressed && tank.cooldown <= 0) {
      for (const target of state.tanks) {
        if (!target.alive || target.playerId === tank.playerId) continue;
        state.nuclearStrikes.push({ id: state.nextBulletId++, ownerId: tank.playerId, targetId: target.playerId, x: target.x, y: target.y, age: 0, dropIndex: 0, nextDrop: .8, seed: state.settings.seed + state.round * 7919, points: [] });
      }
      tank.nuclearTarget = undefined; tank.weapon = null; tank.ammo = 0; tank.cooldown = 1;
    }
    return true;
  }
  if (kind === "frag") {
    const active = state.bullets.find((bullet) => bullet.ownerId === tank.playerId && bullet.kind === kind && !bullet.fragment);
    if (active) {
      if (pressed && active.age > .12) {
        state.bullets = state.bullets.filter((bullet) => bullet.id !== active.id);
        explode(state, tank.playerId, active.x, active.y);
        tank.weapon = null; tank.cooldown = .3;
      }
    } else if (tank.ammo <= 0) {
      tank.weapon = null;
    } else if (pressed && tank.cooldown <= 0) {
      const muzzle = muzzlePosition(tank, state.maze, 5);
      if (muzzle) {
        const { x, y } = muzzle;
        state.bullets.push({ id: state.nextBulletId++, ownerId: tank.playerId, x, y, vx: Math.cos(tank.angle) * 125, vy: Math.sin(tank.angle) * 125, age: 0, kind });
        tank.ammo = 0; tank.cooldown = .3;
      }
    }
    return true;
  }
  return false;
}
