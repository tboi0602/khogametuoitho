import { arenaCenter, mainFloor, weapons, width } from "./arena";
import { getArena } from "./arenas";
import { distance, type Position, type World } from "./model";

export function pick<T>(state: { randomState: number }, choices: readonly T[]): T {
  state.randomState = (Math.imul(state.randomState, 1664525) + 1013904223) >>> 0;
  return choices[Math.floor(state.randomState / 0x1_0000_0000 * choices.length)];
}

function spawnWeapon(world: World, point: Position) {
  const occupied = new Set(world.items.map(item => item.weapon));
  world.items.push({
    id: world.nextItem++, ...point, weapon: pick(world, weapons.filter(weapon => !occupied.has(weapon))),
    vx: 0, vy: 0, lock: 0, thrown: 0, owner: null,
  });
}

export function stockOpeningWeapons(world: World) {
  const offset = pick(world, [260, 290, 335]);
  spawnWeapon(world, { x: arenaCenter - offset, y: mainFloor.y - 10 });
  spawnWeapon(world, { x: arenaCenter + offset, y: mainFloor.y - 10 });
}

export function trySupplyWeapon(world: World) {
  const loose = world.items.filter(item => item.weapon !== null);
  if (loose.length >= 4) return;
  const spacedRacks = getArena(world.arenaId).racks
    .map(rack => ({ rack, separation: Math.min(width, ...loose.map(item => distance(item, rack))) }))
    .sort((a, b) => b.separation - a.separation);
  const { rack } = pick(world, spacedRacks.slice(0, 4));
  spawnWeapon(world, { x: rack.x, y: rack.y - 55 });
}
