import { explode } from "./explosives";
import { traceDeathRay, traceLaser } from "./laser";
import { circleHitsWall } from "./maze";
import type { Tank, TankInput, TankMazeState } from "./types";

export function controlledMissile(state: TankMazeState, tank: Tank) {
  return state.bullets.find((bullet) => bullet.ownerId === tank.playerId && bullet.kind === "remote");
}

export function tankLocked(state: TankMazeState, tank: Tank) {
  return (tank.weapon === "deathray" && tank.charge > 0) || Boolean(controlledMissile(state, tank));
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
      const x = tank.x + Math.cos(tank.angle) * 23;
      const y = tank.y + Math.sin(tank.angle) * 23;
      if (!circleHitsWall(x, y, 2, state.maze.walls)) {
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
  if (kind === "frag" || kind === "remote") {
    const active = state.bullets.find((bullet) => bullet.ownerId === tank.playerId && bullet.kind === kind && !bullet.fragment);
    if (active) {
      if (kind === "frag" && pressed && active.age > .12) {
        state.bullets = state.bullets.filter((bullet) => bullet.id !== active.id);
        explode(state, tank.playerId, active.x, active.y);
        tank.weapon = null; tank.cooldown = .3;
      }
    } else if (tank.ammo <= 0) {
      tank.weapon = null;
    } else if (pressed && tank.cooldown <= 0) {
      const x = tank.x + Math.cos(tank.angle) * 23;
      const y = tank.y + Math.sin(tank.angle) * 23;
      if (!circleHitsWall(x, y, 5, state.maze.walls)) {
        const speed = kind === "frag" ? 125 : 155;
        state.bullets.push({ id: state.nextBulletId++, ownerId: tank.playerId, x, y, vx: Math.cos(tank.angle) * speed, vy: Math.sin(tank.angle) * speed, age: 0, kind });
        tank.ammo = 0; tank.cooldown = .3;
      }
    }
    return true;
  }
  return false;
}
