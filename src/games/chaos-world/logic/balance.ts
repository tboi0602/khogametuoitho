import { effect } from "./forces";
import type { Fighter, World } from "./model";
import { joltBody } from "./ragdoll";

export function updateBalance(world: World, fighter: Fighter, dt: number, previousVelocity: number) {
  const braced = fighter.input.brace && fighter.grounded;
  const crouch = braced ? 0.42 : 1;
  const inertia = (fighter.vx - previousVelocity) * 0.005 * crouch;
  const target = fighter.input.move * (braced ? 0.12 : fighter.grounded ? 0.35 : 0.21);
  const grip = braced ? 35 : fighter.grounded ? 14 : 5;
  const damping = braced ? 9 : fighter.grounded ? 5.0 : 2.2;
  fighter.spin += (target - fighter.lean) * grip * dt + inertia;
  fighter.spin *= Math.exp(-damping * dt);
  fighter.lean = Math.max(-1.30, Math.min(1.30, fighter.lean + fighter.spin * dt));
  const threshold = braced ? 1.18 : 0.88;
  if (!fighter.grounded || Math.abs(fighter.lean) <= threshold || fighter.stagger > 0) return;
  fighter.stagger = 0.54;
  fighter.windup = null;
  fighter.jumpBuffer = 0;
  fighter.vx += Math.sign(fighter.lean) * 100;
  fighter.vy = Math.min(-95, fighter.vy);
  joltBody(fighter.points, Math.sign(fighter.lean), 0.2, 5);
  effect(world, fighter.x, fighter.y + 20, "#fbbf8a", { kind: "stumble", dx: Math.sign(fighter.lean), dy: 0 });
}

export function balancePercent(fighter: Fighter) {
  return Math.max(0, Math.round(100 - Math.abs(fighter.lean) * 100 / 0.94));
}
