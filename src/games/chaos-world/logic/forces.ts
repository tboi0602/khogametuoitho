import { platformEdgeAllowance, type Weapon } from "./arena";
import type { Platform } from "./arenas";
import { distance, type Body, type EffectStyle, type Fighter, type Position, type World } from "./model";
import { joltBody } from "./ragdoll";
import { kitFor } from "./weapon-kit";

export function effect(world: World, x: number, y: number, color: string, style: EffectStyle) {
  const duration = style.kind === "ko" ? 0.83 : style.strong ? 0.56 : style.kind === "hit" ? 0.48 : 0.35;
  world.flashes.push({ ...style, id: world.nextEffect++, x, y, color, life: duration, duration });
}

export function hit(world: World, fighter: Fighter, dx: number, dy: number, power: number, damage: number,
  at?: Position & { weapon?: Weapon | null; melee?: boolean },
) {
  if (!fighter.hp) return;
  const braced = fighter.input.brace && fighter.grounded && Math.abs(fighter.lean) < 0.75;
  const resistance = fighter.guard ? 0.31 : braced ? 0.57 : 1;
  const force = power * world.settings.knockback / 100 * resistance;
  const weaponMelee = at?.melee && at.weapon;
  fighter.vx += dx * force;
  const lift = at?.melee ? Math.min(weaponMelee ? 120 : 100, 18 + force * 0.24) : at ? Math.min(124, 22 + force * 0.37) : 105 * resistance;
  fighter.vy += dy * force - lift;
  fighter.spin += dx * (at?.melee ? Math.min(5, force * 0.009) : force * 0.015);
  if (power > 115 && !braced && !fighter.guard) fighter.windup = null;
  const recovery = weaponMelee ? 0.48 + Math.min(0.10, force / 9000)
    : at?.melee ? 0.36 + Math.min(0.09, force / 5000) : power < 60 ? 0.10 : 0.24;
  fighter.stun = Math.max(fighter.stun, recovery * resistance);
  fighter.grab = null;
  fighter.coyote = 0;
  fighter.grounded = false;
  const dealt = world.ended ? 0 : Math.min(fighter.hp, damage * world.settings.damage / 100 * (fighter.guard ? 0.35 : braced ? 0.90 : 1));
  fighter.hp = Math.max(0, fighter.hp - dealt);
  if (dealt > 0 && power > 100) world.hitStop = Math.max(world.hitStop, fighter.hp ? (power >= 220 ? 0.048 : 0.025) : 0.064);
  joltBody(fighter.points, dx, dy, Math.min(18, at ? force / 17 : power / 16));
  const color = fighter.hp ? (at?.weapon ? kitFor(at.weapon).tint : "#ffba68") : "#ff6e74";
  effect(world, at?.x ?? fighter.x, at?.y ?? fighter.y - 9, color,
    { kind: fighter.hp ? "hit" : "ko", dx, dy, strong: at ? force >= 235 : power > 235,
      damage: Math.round(dealt), impact: at ? force : undefined });
}

export function bodies(world: World): Body[] {
  return [...world.fighters.filter(fighter => fighter.hp > 0), ...world.items, ...world.projectiles];
}

export function separateFighters(world: World) {
  const fighters = world.fighters;
  for (let i = 0; i < fighters.length; i++) for (let j = i + 1; j < fighters.length; j++) {
    const a = fighters[i];
    const b = fighters[j];
    if (!a.hp || !b.hp || a.grab === b.player.id || b.grab === a.player.id || Math.abs(a.y - b.y) > 32) continue;
    const gap = b.x - a.x;
    if (Math.abs(gap) >= 23) continue;
    const direction = gap < 0 ? -1 : 1;
    const separation = (23 - Math.abs(gap)) * 0.5 * direction;
    a.x -= separation;
    b.x += separation;
    const closing = (a.vx - b.vx) * direction;
    if (closing > 0) {
      const transfer = closing * 0.44 * direction;
      a.vx -= transfer;
      b.vx += transfer;
    }
  }
}

export function radial(body: Body, x: number, y: number, radius: number, force: number) {
  const dx = x - body.x;
  const dy = y - body.y;
  const range = Math.hypot(dx, dy);
  if (range < 1 || range > radius) return;
  const scale = force * (1 - range / radius) / range;
  body.vx += dx * scale;
  body.vy += dy * scale;
}

export function moveBody(body: Body, dt: number, foot: number, platforms: readonly Platform[], passThrough = false) {
  const previousX = body.x;
  const previousY = body.y;
  body.x += body.vx * dt;
  body.y += body.vy * dt;
  body.lock = Math.max(0, body.lock - dt);
  for (const platform of platforms) {
    if (body.vy >= 0 && previousY + foot <= platform.y + 0.5 && body.y + foot >= platform.y) {
      const crossing = (platform.y - foot - previousY) / Math.max(0.001, body.y - previousY);
      const crossingX = previousX + (body.x - previousX) * Math.max(0, Math.min(1, crossing));
      if (crossingX < platform.x - platformEdgeAllowance || crossingX > platform.x + platform.w + platformEdgeAllowance) continue;
      body.y = platform.y - foot;
      body.vy = 0;
      return true;
    }
    const underside = platform.y + platform.h;
    if (!passThrough && body.x >= platform.x && body.x <= platform.x + platform.w &&
        body.vy < 0 && previousY - foot >= underside && body.y - foot <= underside) {
      body.y = underside + foot;
      body.vy = 0;
      return false;
    }
  }
  return false;
}

export function updateFields(world: World, dt: number) {
  const movable = bodies(world);
  for (const field of world.vortices) {
    field.life -= dt;
    for (const body of movable) radial(body, field.x, field.y, 230, 1500 * dt);
    field.tick -= dt;
    if (field.tick <= 0) {
      field.tick = 0.46;
      for (const fighter of world.fighters) {
        if (distance(fighter, field) < 52) hit(world, fighter, 0, -0.1, 16, 6);
      }
    }
  }
  world.vortices = world.vortices.filter(field => field.life > 0);
  for (const rope of world.ropes) {
    rope.life -= dt;
    const owner = world.fighters.find(fighter => fighter.player.id === rope.owner && fighter.hp);
    const target = world.fighters.find(fighter => fighter.player.id === rope.target && fighter.hp);
    if (!owner || (rope.target && !target)) { rope.life = 0; continue; }
    if (target) { rope.x = target.x; rope.y = target.y; }
    const separation = distance(owner, rope);
    const tension = Math.max(0, separation - 74) * dt * 13;
    radial(owner, rope.x, rope.y, 2000, tension);
    if (target) radial(target, owner.x, owner.y, 2000, tension);
  }
  world.ropes = world.ropes.filter(rope => rope.life > 0);
  for (const body of movable) {
    if (body.lock > 0) continue;
    const entrance = world.gates.find(gate => distance(gate, body) < 24 &&
      world.gates.some(other => other.owner === gate.owner && other.side !== gate.side));
    if (!entrance) continue;
    const exit = world.gates.find(gate => gate.owner === entrance.owner && gate.side !== entrance.side)!;
    const speed = Math.max(150, Math.hypot(body.vx, body.vy));
    effect(world, entrance.x, entrance.y, "#61f5df", { kind: "warp" });
    effect(world, exit.x, exit.y, "#ffaf68", { kind: "warp" });
    body.x = exit.x + exit.dx * 34;
    body.y = exit.y + exit.dy * 34;
    body.vx = exit.dx * speed;
    body.vy = exit.dy * speed;
    body.lock = 0.45;
  }
}
