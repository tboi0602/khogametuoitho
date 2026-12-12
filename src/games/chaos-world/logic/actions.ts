import { weaponNames } from "./arena";
import { getArena } from "./arenas";
import { effect, hit } from "./forces";
import { distance, type Fighter, type Item, type World } from "./model";

export function nearbyWeapon(world: World, fighter: Fighter) {
  let nearest: Item | undefined;
  let best = 62;
  const reach = { x: fighter.x, y: fighter.y + 6 };
  for (const item of world.items) {
    if (!item.weapon || item.thrown > 0 || (item.owner === fighter.player.id && (item.pickupLock ?? 0) > 0)) continue;
    const gap = distance(reach, item);
    if (gap < best) {
      nearest = item;
      best = gap;
    }
  }
  return nearest;
}

export function interactionHint(world: World, fighter: Fighter) {
  const { crane } = getArena(world.arenaId);
  if (world.crane <= 0 && distance(fighter, crane) < 74 && (fighter.hp || fighter.energy >= 25)) return "Bật cần cẩu";
  if (!fighter.hp) return world.settings.ghost === "on" && fighter.energy >= 25 && world.items.some(item => distance(item, fighter) < 85) ? "Đẩy đồ vật" : null;
  if (fighter.grab) return "Thả người đang túm";
  const item = nearbyWeapon(world, fighter);
  if (item?.weapon) return (fighter.weapon ? "Đổi sang " : "Nhặt ") + weaponNames[item.weapon];
  return grappleTarget(world, fighter) ? "Túm đối thủ" : null;
}

function grappleTarget(world: World, fighter: Fighter) {
  return world.fighters.find(candidate => candidate !== fighter && candidate.hp &&
    candidate.grab !== fighter.player.id && distance(candidate, fighter) < 43);
}

export function drop(world: World, fighter: Fighter, throwIt: boolean) {
  if (!fighter.weapon) return;
  const { aimX, aimY } = fighter.input;
  const speed = throwIt ? 710 : 74;
  const direction = throwIt ? (aimX || aimY ? aimX : fighter.facing) : -fighter.facing;
  world.items.push({
    id: world.nextItem++, x: fighter.x + direction * 28, y: fighter.y - 10,
    vx: direction * speed + (throwIt ? fighter.vx * 0.22 : 0), vy: throwIt ? aimY * speed - 38 : -120, lock: 0,
    weapon: fighter.weapon, owner: fighter.player.id, thrown: throwIt ? 0.9 : 0,
    pickupLock: throwIt ? 0.75 : 0.55,
  });
  if (throwIt) effect(world, fighter.x, fighter.y - 10, "#ffd694", { kind: "throw", dx: direction, dy: aimY });
  fighter.weapon = null;
}

export function interact(world: World, fighter: Fighter) {
  const { crane } = getArena(world.arenaId);
  if (distance(fighter, crane) < 74 && world.crane <= 0 && (fighter.hp > 0 || fighter.energy >= 25)) {
    if (!fighter.hp) fighter.energy -= 25;
    world.crane = 3.6;
    world.items.push({ id: world.nextItem++, weapon: null, x: crane.x, y: crane.y - 135, vx: 0, vy: 120, lock: 0, thrown: 3, owner: fighter.player.id });
    effect(world, crane.x, crane.y, "#fbc263", { kind: "crane", strong: true });
    return;
  }
  if (!fighter.hp) {
    if (fighter.energy < 25) return;
    const item = world.items.find(candidate => distance(candidate, fighter) < 85);
    if (!item) return;
    fighter.energy -= 25;
    item.vx += fighter.input.aimX * 210;
    item.vy -= 170;
    effect(world, item.x, item.y, "#aeefff", { kind: "pickup" });
    return;
  }
  if (fighter.grab) {
    fighter.grab = null;
    return;
  }
  const item = nearbyWeapon(world, fighter);
  if (item?.weapon) {
    const swap = fighter.weapon;
    fighter.weapon = item.weapon;
    if (swap) {
      item.weapon = swap;
      item.owner = fighter.player.id;
      item.pickupLock = 0.55;
      item.vx = -fighter.facing * 55;
      item.vy = -105;
    } else {
      world.items = world.items.filter(candidate => candidate !== item);
    }
    effect(world, fighter.x, fighter.y - 12, "#75f2e0", { kind: "pickup" });
    return;
  }
  const target = grappleTarget(world, fighter);
  if (target) fighter.grab = target.player.id;
}

export function toss(world: World, fighter: Fighter) {
  const captive = world.fighters.find(target => target.player.id === fighter.grab && target.hp);
  fighter.grab = null;
  if (captive) hit(world, captive, fighter.input.aimX, fighter.input.aimY, 330, 14);
  else drop(world, fighter, true);
}
