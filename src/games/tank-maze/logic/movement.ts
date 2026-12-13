import { hullFits } from "./physics";
import { tankLocked } from "./special-weapons";
import type { Maze, Tank, TankInput, TankMazeSettings } from "./types";

const MOVE_SPEED = 105;
const TURN_SPEED = 4.5;
const GEAR2_SPEED = 1.55;

// Authority passes the live tank. The guest predicts on a disposable copy.
export function moveTank(tank: Tank, input: TankInput, maze: Maze,
  settings: Pick<TankMazeSettings, "turnSpeed" | "moveSpeed">, dt: number) {
  const locked = tankLocked(tank);
  const skillActive = tank.skillTime > 0;
  const movementScale = skillActive && tank.character === "luffy" ? GEAR2_SPEED : 1;
  const nextAngle = input.aimAngle === undefined
    ? tank.angle + ((input.turnRight ? 1 : 0) - (input.turnLeft ? 1 : 0)) * (settings.turnSpeed ?? TURN_SPEED) * movementScale * dt
    : input.aimAngle;
  const turnLimit = (settings.turnSpeed ?? TURN_SPEED) * movementScale * dt;
  const aimDelta = input.aimAngle === undefined ? 0 : Math.atan2(Math.sin(input.aimAngle - tank.angle), Math.cos(input.aimAngle - tank.angle));
  const resolvedAngle = input.aimAngle === undefined ? nextAngle : tank.angle + Math.max(-turnLimit, Math.min(turnLimit, aimDelta));
  // Turning should follow the hull, not the swept barrel. A nearby wall
  // may block a shot, but it should never make the tank feel stuck while
  // the body itself still has room to rotate.
  if (!locked && hullFits(maze, tank.x, tank.y)) tank.angle = resolvedAngle;
  const direction = locked ? 0 : (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
  const nextX = tank.x + Math.cos(tank.angle) * (settings.moveSpeed ?? MOVE_SPEED) * movementScale * direction * dt;
  const nextY = tank.y + Math.sin(tank.angle) * (settings.moveSpeed ?? MOVE_SPEED) * movementScale * direction * dt;
  if (hullFits(maze, nextX, tank.y)) tank.x = nextX;
  if (hullFits(maze, tank.x, nextY)) tank.y = nextY;
}
