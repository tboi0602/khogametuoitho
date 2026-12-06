import { explode } from "./explosives";
import { traceDeathRay, traceLaser } from "./laser";
import { circleHitsWall } from "./maze";
import { muzzlePosition } from "./physics";
import type { Tank, TankInput, TankMazeState } from "./types";

export function tankLocked(tank: Tank) {
  return (tank.weapon === "deathray" && tank.charge > 0) || (tank.weapon === "nuclear" && tank.nuclearTarget !== undefined);
}

// Returns true when this weapon owns the trigger; normal shells must not fire too.
export function fireSpecial(state: TankMazeState, tank: Tank, input: TankInput, pressed: boolean, dt: number, eliminated: Set<string>) {
  const kind = tank.weapon;
  if (kind === "deathray") {
    if (tank.charge > 0) {
      tank.charge = Math.max(0, tank.charge - dt);
      if (tank.charge === 0) {
        const shot = traceDeathRay(tank, state.maze, state.tanks);
        state.lasers.push({ id: state.nextBulletId++, ownerId: tank.playerId, points: shot.points, age: 0, kind: "deathray" });
        shot.hitPlayerIds.forEach((id) => eliminated.add(id));
        tank.weapon = null; tank.ammo = 0; tank.cooldown = .6;
      }
    } else if (pressed && tank.cooldown <= 0) tank.charge = 2;
    return true;
  }
  if (kind === "laser") {
    if (input.fire && tank.cooldown <= 0) {
      if (muzzlePosition(tank, state.maze, 2)) {
        const shot = traceLaser(tank, state.maze, state.tanks);
        state.lasers.push({ id: state.nextBulletId++, ownerId: tank.playerId, points: shot.points, age: 0, kind: "laser" });
        if (shot.hitPlayerId) eliminated.add(shot.hitPlayerId);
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
    if (tank.nuclearTarget && tank.charge <= 0) {
      const targetSpeed = 150 * dt;
      const nextX = tank.nuclearTarget.x + ((input.turnRight ? 1 : 0) - (input.turnLeft ? 1 : 0)) * targetSpeed;
      const nextY = tank.nuclearTarget.y + ((input.backward ? 1 : 0) - (input.forward ? 1 : 0)) * targetSpeed;
      tank.nuclearTarget.x = Math.max(18, Math.min(state.maze.width - 18, nextX));
      tank.nuclearTarget.y = Math.max(18, Math.min(state.maze.height - 18, nextY));
    }
    if (tank.nuclearTarget && tank.charge > 0) {
      tank.charge = Math.max(0, tank.charge - dt);
      if (tank.charge === 0) {
        const target = tank.nuclearTarget;
        state.blasts.push({ id: state.nextBulletId++, ownerId: tank.playerId, x: target.x, y: target.y, age: 0, nuclear: true, radius: 82 });
        for (const victim of state.tanks) {
          // Include the tank hull radius so touching the warning ring still
          // counts as a hit, matching what the player sees on screen.
          if (victim.alive && Math.hypot(victim.x - target.x, victim.y - target.y) <= 82 + 10) eliminated.add(victim.playerId);
        }
        tank.nuclearTarget = undefined; tank.weapon = null; tank.ammo = 0; tank.cooldown = 1;
      }
    } else if (pressed && tank.cooldown <= 0) {
      if (!tank.nuclearTarget) {
        const distance = 120;
        tank.nuclearTarget = { x: tank.x + Math.cos(tank.angle) * distance, y: tank.y + Math.sin(tank.angle) * distance };
        tank.nuclearTarget.x = Math.max(20, Math.min(state.maze.width - 20, tank.nuclearTarget.x));
        tank.nuclearTarget.y = Math.max(20, Math.min(state.maze.height - 20, tank.nuclearTarget.y));
      } else tank.charge = 1.5;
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
