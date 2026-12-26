import { v3 } from "../math";
import { RAPIER, worldGroups, type World } from "../physics";
import { spawnWeapon } from "./handling";
import { COAL_LIMIT, HEAP, heapPoint, LOOSE_COAL } from "./maps/train";
import type { Round } from "./round";

export function buildCoalHeap(world: World) {
  const vertices: number[] = [];
  for (let i = 0; i < HEAP.sides; i++) {
    const a = i * Math.PI * 2 / HEAP.sides;
    vertices.push(...heapPoint(a, 1), ...heapPoint(a, HEAP.top));
  }
  const shape = RAPIER.ColliderDesc.convexHull(new Float32Array(vertices))!;
  return world.createCollider(shape.setFriction(0.82).setCollisionGroups(worldGroups),
    world.createRigidBody(RAPIER.RigidBodyDesc.fixed()));
}

function rollingCoal(world: World, id: number, i: number) {
  const angle = i * 2.399963;
  const radius = 0.31 + ((i * 7) % 11) * 0.061;
  const [x, y, z] = heapPoint(angle, radius);
  const w = spawnWeapon(world, id, "coal", v3(x, y + 0.43, z));
  // Coast down the slope, then settle on the deck. Picking up a lump
  // removes this extra drag so a thrown lump flies normally.
  w.body.setLinearDamping(1.55);
  w.body.setAngularDamping(2.6);
  return w;
}

export function initialCoal(world: World) {
  return Array.from({ length: LOOSE_COAL }, (_, i) => rollingCoal(world, i + 1, i));
}

export function replenishCoal(r: Round, loose: number) {
  const race = r.train;
  if (!race || loose >= LOOSE_COAL || r.weapons.length >= COAL_LIMIT || r.seconds < race.nextCoal) return;
  const id = ++r.nextId;
  r.weapons.push(rollingCoal(r.world, id, id - 1));
  race.nextCoal = r.seconds + 0.45;
}
