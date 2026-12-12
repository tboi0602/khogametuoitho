import { hit } from "./forces";
import { traceFighter } from "./hit-volumes";
import { rig } from "./ragdoll";
import type { Fighter, World } from "./model";
import { kitFor, meleeFor } from "./weapon-kit";

export function turnGrip(fighter: Fighter, dt: number) {
  const { grip, input } = fighter;
  const profile = meleeFor(fighter.weapon);
  const mass = profile?.weight ?? 0.84;
  if (grip.weapon !== fighter.weapon) {
    grip.weapon = fighter.weapon;
    grip.last = null;
    grip.contacts = [];
  }
  if (input.aimX || input.aimY) {
    const desired = Math.atan2(input.aimY, input.aimX);
    if (!profile) { grip.angle = desired; grip.speed = 0; }
    const gap = Math.atan2(Math.sin(desired - grip.angle), Math.cos(desired - grip.angle));
    const control = fighter.stagger ? 0.24 : fighter.stun ? 0.52 : 1;
    grip.speed += gap * (78 / mass) * control * dt;
  }
  grip.speed *= Math.exp(-6.6 * dt / Math.sqrt(mass));
  grip.speed = Math.max(-10.5, Math.min(10.5, grip.speed));
  const rotation = grip.angle + grip.speed * dt;
  grip.angle = Math.atan2(Math.sin(rotation), Math.cos(rotation));
  fighter.meleeRecovery = Math.max(0, fighter.meleeRecovery - dt);
}

export function resolveMelee(world: World, fighter: Fighter, dt: number) {
  const { grip } = fighter;
  const profile = meleeFor(fighter.weapon);
  if (!profile || !fighter.hp) {
    grip.last = null;
    return;
  }
  const hand = fighter.points[rig.hand];
  const tip = { x: hand.x + Math.cos(grip.angle) * profile.reach, y: hand.y + Math.sin(grip.angle) * profile.reach };
  const from = grip.last;
  grip.last = tip;
  if (!from || Math.hypot(tip.x - from.x, tip.y - from.y) > 75) {
    grip.contacts = [];
    return;
  }
  const touching: string[] = [];
  const tipVX = (tip.x - from.x) / dt;
  const tipVY = (tip.y - from.y) / dt;
  for (const target of world.fighters) {
    if (target === fighter || !target.hp || fighter.grab === target.player.id) continue;
    const contact = traceFighter(from, tip, profile.radius, target);
    if (!contact) continue;
    const id = target.player.id;
    touching.push(id);
    if (grip.contacts.includes(id) || target.meleeRecovery > 0) continue;
    const relativeX = tipVX - target.vx;
    const relativeY = tipVY - target.vy;
    const momentum = Math.hypot(relativeX, relativeY) * profile.weight;
    const closing = relativeX * (target.x - from.x) + relativeY * (target.y - 12 - from.y);
    if (momentum < 36 || (closing < 0 && contact.time === 0)) continue;
    const headMultiplier = contact.head ? 1.55 : 1;
    const { damage: baseDamage } = kitFor(fighter.weapon);
    const damage = Math.round(Math.min(contact.head ? 24 : 17, (2 + baseDamage * 0.58 * Math.min(1, momentum / 625)) * headMultiplier));
    const armed = fighter.weapon !== null;
    const push = armed ? 365 + Math.min(285, momentum * 0.32) : 132 + Math.min(150, momentum * 0.195);
    const side = Math.sign(target.x - fighter.x) || fighter.facing;
    const vertical = Math.max(-0.31, Math.min(armed ? -0.17 : 0.17, relativeY / Math.max(1, momentum)));
    target.meleeRecovery = armed ? 0.70 : 0.48;
    hit(world, target, side, vertical, push, damage, { ...contact.at, weapon: fighter.weapon, melee: true });
    fighter.vx -= side * Math.min(87, push * 0.24);
    fighter.spin -= side * Math.min(1.85, push * 0.0055);
  }
  grip.contacts = touching;
}
