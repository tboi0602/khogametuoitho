import type { Tank, TankInput, Vec2 } from "./types";

export function keyboardInput(keys: Set<string>, player: 0 | 1, seq: number, classic: boolean): TankInput {
  if (player === 1) return { seq, forward: keys.has("ArrowUp"), backward: keys.has("ArrowDown"), turnLeft: keys.has("ArrowLeft"), turnRight: keys.has("ArrowRight"), fire: keys.has(classic ? "KeyM" : "Enter") };
  return {
    seq, forward: keys.has(classic ? "KeyE" : "KeyW"), backward: keys.has(classic ? "KeyD" : "KeyS"),
    turnLeft: keys.has(classic ? "KeyS" : "KeyA"), turnRight: keys.has(classic ? "KeyF" : "KeyD"), fire: keys.has(classic ? "KeyQ" : "Space"),
  };
}

export function mouseInput(tank: Tank, target: Vec2 | null, fire: boolean, seq: number): TankInput {
  const angle = target ? Math.atan2(target.y - tank.y, target.x - tank.x) - tank.angle : 0;
  const delta = Math.atan2(Math.sin(angle), Math.cos(angle));
  const distant = Boolean(target && Math.hypot(target.x - tank.x, target.y - tank.y) > 12);
  return { seq, forward: distant && Math.abs(delta) < .6, backward: false, turnLeft: distant && delta < -.04, turnRight: distant && delta > .04, fire };
}
