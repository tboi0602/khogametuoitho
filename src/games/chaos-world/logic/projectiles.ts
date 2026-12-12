import { height, width, type Weapon } from "./arena";
import { getArena } from "./arenas";
import { effect, hit } from "./forces";
import { traceBox, traceFighter } from "./hit-volumes";
import { distance, type Fighter, type Position, type Projectile, type World } from "./model";
import { rig } from "./ragdoll";
import { kitFor, meleeFor } from "./weapon-kit";

const speed: Partial<Record<Weapon, number>> = {
  magnet: 390, hook: 440, vortex: 340, portal: 420, gravity: 375, frost: 415, tesla: 450, rocket: 325,
};
const range = 2.25;
const projectileRadius = (weapon: Weapon) => weapon === "rocket" || weapon === "vortex" ? 8 : 5;
const aimAngle = (fighter: Fighter) => (fighter.input.aimX || fighter.input.aimY)
  ? Math.atan2(fighter.input.aimY, fighter.input.aimX) : fighter.grip.angle;

function launch(world: World, fighter: Fighter, weapon: Weapon, angle: number, damageScale: number) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const hand = fighter.points[rig.hand];
  const velocity = speed[weapon] ?? 400;
  world.projectiles.push({
    id: world.nextProjectile++, weapon, owner: fighter.player.id, life: range, damageScale,
    x: hand.x + dx * 13, y: hand.y + dy * 13, radius: projectileRadius(weapon), lock: 0,
    vx: dx * velocity + fighter.vx * 0.48, vy: dy * velocity + fighter.vy * 0.40,
  });
}

export function fire(world: World, fighter: Fighter) {
  if (!fighter.weapon || meleeFor(fighter.weapon)) return;
  const weapon = fighter.weapon;
  const kit = kitFor(weapon);
  const direction = aimAngle(fighter);
  launch(world, fighter, weapon, direction, 1);
  effect(world, fighter.points[rig.hand].x, fighter.points[rig.hand].y, kit.tint,
    { kind: "muzzle", dx: Math.cos(direction), dy: Math.sin(direction) });
  fighter.cooldown = Math.max(0.78, kit.interval + 0.23);
  fighter.vx -= Math.cos(direction) * (weapon === "rocket" ? 79 : 25);
  fighter.spin -= Math.cos(direction) * 0.65;
}

export function fireBarrage(world: World, fighter: Fighter) {
  const direction = aimAngle(fighter);
  for (const spread of [-0.22, 0, 0.22]) launch(world, fighter, "rocket", direction + spread, 0.66);
}

function impact(world: World, bullet: Projectile, at: Position, target?: Fighter, head = false) {
  const kit = kitFor(bullet.weapon);
  const velocity = Math.hypot(bullet.vx, bullet.vy) || 1;
  const dx = bullet.vx / velocity;
  const dy = bullet.vy / velocity;
  if (target) {
    const damage = kit.damage * bullet.damageScale * (head ? 1.45 : 1);
    hit(world, target, dx, dy, 120 + Math.min(95, velocity * 0.16), damage, { ...at, weapon: bullet.weapon });
  }
  if (bullet.weapon !== "rocket") {
    if (!target) effect(world, at.x, at.y, kit.tint, { kind: "hit", dx, dy });
    return;
  }
  effect(world, at.x, at.y, kit.tint, { kind: "rocket", strong: true });
  for (const other of world.fighters) {
    if (!other.hp || other === target || other.player.id === bullet.owner) continue;
    const gap = distance(other, at);
    if (gap >= 82) continue;
    const scale = 1 - gap / 82;
    const angle = Math.atan2(other.y - at.y, other.x - at.x);
    hit(world, other, Math.cos(angle), Math.sin(angle), 80 + 65 * scale, 11 * scale * bullet.damageScale);
  }
}

export function stepProjectiles(world: World, dt: number) {
  const { platforms } = getArena(world.arenaId);
  world.projectiles = world.projectiles.filter(bullet => {
    bullet.life -= dt;
    if (bullet.life <= 0) return false;
    bullet.vy += (bullet.weapon === "rocket" ? 275 : 390) * world.settings.gravity / 100 * dt;
    const from = { x: bullet.x, y: bullet.y };
    const to = { x: from.x + bullet.vx * dt, y: from.y + bullet.vy * dt };
    bullet.x = to.x;
    bullet.y = to.y;
    bullet.lock = Math.max(0, bullet.lock - dt);
    let wall = Infinity;
    for (const platform of platforms) wall = Math.min(wall, traceBox(from, to, platform, bullet.radius) ?? Infinity);
    let best: { time: number; at: Position; fighter: Fighter; head: boolean } | null = null;
    for (const fighter of world.fighters) {
      if (!fighter.hp || fighter.player.id === bullet.owner) continue;
      const contact = traceFighter(from, to, bullet.radius, fighter);
      if (contact && contact.time < wall && (!best || contact.time < best.time)) best = { ...contact, fighter };
    }
    if (best) {
      impact(world, bullet, best.at, best.fighter, best.head);
      return false;
    }
    if (wall !== Infinity) {
      impact(world, bullet, { x: from.x + (to.x - from.x) * wall, y: from.y + (to.y - from.y) * wall });
      return false;
    }
    return bullet.x > -100 && bullet.x < width + 100 && bullet.y > -160 && bullet.y < height + 100;
  });
}
