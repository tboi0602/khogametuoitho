import { fighterFootOffset, height, width } from "./arena";
import { getArena } from "./arenas";
import { interact, toss } from "./actions";
import { updateBalance } from "./balance";
import { castSkill } from "./combat";
import { moveBody } from "./forces";
import { distance, type Fighter, type World } from "./model";
import { fire } from "./projectiles";
import { kitFor } from "./weapon-kit";

const approach = (value: number, target: number, delta: number) =>
  value + Math.max(-delta, Math.min(delta, target - value));

export const motion = {
  speed: 202, groundAcceleration: 695, airAcceleration: 215, braking: 380,
  gravity: 1120, jump: 600, coyote: 0.10, jumpBuffer: 0.14,
};

export function moveFighter(world: World, fighter: Fighter, dt: number) {
  const { input, presses } = fighter;
  fighter.cooldown = Math.max(0, fighter.cooldown - dt);
  fighter.skillCooldown = Math.max(0, fighter.skillCooldown - dt);
  fighter.swing = Math.max(0, fighter.swing - dt);
  fighter.stun = Math.max(0, fighter.stun - dt);
  fighter.gravityTime = Math.max(0, fighter.gravityTime - dt);
  fighter.stagger = Math.max(0, fighter.stagger - dt);
  fighter.guard = Math.max(0, fighter.guard - dt);
  fighter.chill = Math.max(0, fighter.chill - dt);
  if (!fighter.hp) {
    if (world.settings.ghost === "on") {
      fighter.x = Math.max(30, Math.min(width - 30, fighter.x + input.move * 175 * dt));
      fighter.y = Math.max(35, Math.min(height - 45, fighter.y + (input.jump ? -1 : input.aimY) * 120 * dt));
      fighter.energy = Math.min(100, fighter.energy + 9 * dt);
      if (presses.use || presses.attack) interact(world, fighter);
    }
    return;
  }

  const gravityScale = world.settings.gravity / 100;
  const gravity = motion.gravity * gravityScale;
  const previousVelocity = fighter.vx;
  const braced = input.brace && fighter.grounded;
  fighter.coyote = fighter.grounded ? motion.coyote : Math.max(0, fighter.coyote - dt);
  fighter.jumpBuffer = presses.jump ? motion.jumpBuffer : Math.max(0, fighter.jumpBuffer - dt);
  if (Math.abs(input.aimX) > 0.12) fighter.facing = input.aimX < 0 ? -1 : 1;
  if (!fighter.stun && !fighter.stagger) {
    const acceleration = braced ? 1460 : fighter.grounded ? (input.move ? motion.groundAcceleration : motion.braking) : input.move ? motion.airAcceleration : 58;
    const traction = (braced ? 0.30 : 1) * (fighter.chill ? 0.67 : 1) * (fighter.windup ? 0.64 : 1);
    fighter.vx = approach(fighter.vx, input.move * motion.speed * traction, acceleration * dt);
  } else {
    fighter.vx *= Math.exp(-0.65 * dt);
    fighter.vx += input.move * 125 * dt;
  }
  if (fighter.gravityTime) fighter.vx += fighter.gravityX * gravity * dt;
  fighter.vy = Math.min(900, fighter.vy + (fighter.gravityTime ? fighter.gravityY : 1) * gravity * dt);
  if (fighter.jumpBuffer > 0 && fighter.coyote > 0 && !fighter.stun && !fighter.stagger && !braced && Math.abs(fighter.lean) < 0.74) {
    fighter.vy = -motion.jump * Math.sqrt(gravityScale);
    fighter.coyote = 0;
    fighter.jumpBuffer = 0;
    fighter.grounded = false;
  }
  if (!input.jump && fighter.vy < -215 && !fighter.stun && !fighter.swing) {
    fighter.vy = approach(fighter.vy, -215, 1220 * dt);
  }
  if (presses.use) interact(world, fighter);
  if (presses.toss) toss(world, fighter);
  if (fighter.windup?.weapon !== fighter.weapon || fighter.stagger) fighter.windup = null;
  const special = presses.special && fighter.skillCooldown <= 0;
  if (fighter.windup) {
    fighter.windup.time -= dt;
    if (fighter.windup.time <= 0) {
      fighter.windup = null;
      castSkill(world, fighter);
    }
  } else if (!fighter.stagger) {
    if (special) {
      const weight = kitFor(fighter.weapon).interval;
      const windup = 0.10 + weight * 0.075 + Math.abs(fighter.lean) * 0.045;
      fighter.windup = { time: windup, total: windup, weapon: fighter.weapon };
    } else if ((input.attack || presses.attack) && fighter.cooldown <= 0) fire(world, fighter);
  }

  const softPlatforms = fighter.gravityTime === 0 || fighter.gravityY > 0;
  fighter.grounded = moveBody(fighter, dt, fighterFootOffset, getArena(world.arenaId).platforms, softPlatforms);
  updateBalance(world, fighter, dt, previousVelocity);
  if (fighter.grounded) fighter.stride = (fighter.stride + Math.abs(fighter.vx) * dt / 15) % (Math.PI * 2);

  const captive = world.fighters.find(target => target.player.id === fighter.grab && target.hp);
  if (!captive || distance(captive, fighter) >= 103) {
    fighter.grab = null;
    return;
  }
  captive.vx += ((fighter.x + fighter.facing * 29 - captive.x) * 40 + (fighter.vx - captive.vx) * 3) * dt;
  captive.vy += ((fighter.y - captive.y) * 40 + (fighter.vy - captive.vy) * 3) * dt;
}
