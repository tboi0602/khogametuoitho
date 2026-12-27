import { idleInput } from "../../ragdoll/pilot";
import { RAPIER, solidQueryGroups } from "../../physics";
import { v3 } from "../../math";
import { FRONT, insideYard } from "../maps/orchard-fence";
import { distance, type Flat } from "../maps/orchard";
import { DOOR_WIDTH, DOOR_Z, doorX } from "../maps/orchard-coop";
import type { Fighter, Round } from "../round";
import { guardFor, position, trespassing, type Orchard } from "./harvest";
import { stagger } from "../train-combat";

function blocked(g: Orchard, p: Flat, radius: number) {
  if (Math.abs(p.z - DOOR_Z) < 0.08 + radius &&
    g.coop.doors.some(({ side }) => Math.abs(p.x - doorX(side, g.coop.open)) < DOOR_WIDTH / 2 + radius)) return true;
  return g.garden.obstacles.some(
    ({ at, size }) => Math.abs(p.x - at[0]) < size[0] / 2 + radius && Math.abs(p.z - at[2]) < size[2] / 2 + radius,
  );
}

export function throwSandal(r: Round, g: Orchard, keeper: Fighter) {
  const guard = guardFor(g, keeper.person.id)!;
  if (r.seconds < guard.nextThrow) return;
  const { x, z } = position(keeper);
  if (!insideYard(g.garden.edge, { x, z })) return;
  guard.sandal = { x, z, yaw: keeper.pilot.input.yaw, until: r.seconds + 0.82 };
  guard.nextThrow = r.seconds + 3.5;
}

export function setTrap(r: Round, g: Orchard, keeper: Fighter) {
  const { x, z } = position(keeper);
  const guard = guardFor(g, keeper.person.id)!;
  if (!insideYard(g.garden.edge, { x, z }) || r.seconds < guard.nextTrap || !keeper.pilot.grounded) return;
  g.traps.push({ x, z, owner: keeper.person.id, until: r.seconds + 20 });
  guard.nextTrap = r.seconds + 9;
}

function nearest(g: Orchard, r: Round, origin: Flat, limit: number, needSight = false) {
  let target: Fighter | undefined;
  for (const f of r.fighters) {
    if (!trespassing(g, f) || f.health.immuneUntil > r.seconds) continue;
    const p = position(f);
    const d = distance(p, origin);
    if (d < limit) {
      if (needSight) {
        const eye = v3(origin.x, 0.97, origin.z);
        const ray = new RAPIER.Ray(eye, v3(p.x - eye.x, p.y + 0.18 - eye.y, p.z - eye.z));
        if (r.world.castRay(ray, 1, true, undefined, solidQueryGroups)) continue;
      }
      target = f;
      limit = d;
    }
  }
  return target;
}

// Pick a passable heading around trunks and the chicken coop.
function heading(g: Orchard, p: Flat, dest: Flat, radius: number) {
  const a = Math.atan2(dest.x - p.x, dest.z - p.z);
  for (const turn of [0, 0.48, -0.48, 0.95, -0.95, 1.52, -1.52, 1.95, -1.95]) {
    const yaw = a + turn;
    if (![0.12, 0.55, 1].some((t) => blocked(g, { x: p.x + Math.sin(yaw) * t, z: p.z + Math.cos(yaw) * t }, radius)))
      return yaw;
  }
  return a;
}

export function autoKeeper(r: Round, g: Orchard, f: Fighter) {
  const p = position(f);
  const guard = guardFor(g, f.person.id)!;
  const target = g.winnerTeam ? undefined : nearest(g, r, p, 55);
  const dest = target
    ? position(target)
    : { x: 13 * Math.sin(r.seconds * 0.22 + f.person.seat * 2.1), z: -9.7 - 0.5 * g.guards.indexOf(guard) };
  const d = distance(p, dest);
  const waypoint = g.waypoint(guard, p, dest, r.seconds);
  const yaw = heading(g, p, waypoint, 0.32);
  f.pilot.input = { ...idleInput(yaw), mz: d > 1 ? 1 : 0, sprint: !!target && d > 5 };
  if (target && waypoint === dest && r.seconds > 8 && d > 5 && d < 8 && guard.nextThrow <= r.seconds) {
    throwSandal(r, g, f);
    guard.nextThrow = r.seconds + 7;
  }
}

export function patrol(r: Round, g: Orchard, dt: number) {
  for (const [i, dog] of g.dogs.entries()) {
    if (r.seconds >= dog.until) dog.investigate = -1;
    const tree = g.garden.trees[dog.investigate];
    const target = !g.winnerTeam && dog.rest <= r.seconds ? nearest(g, r, dog, 8, true) : undefined;
    dog.target = target?.person.id ?? "";
    dog.speed = 0;
    const depth = g.garden.edge - 10;
    const dest = target
      ? position(target)
      : tree ?? {
          x: (g.garden.edge - 9) * Math.sin(r.seconds * 0.16 + i * 2),
          z: -10 - depth * (0.48 - 0.38 * Math.cos(r.seconds * 0.23 + i * 1.8)),
        };
    const remaining = distance(dog, dest) - (tree && !target ? 1.6 : 0);
    if (tree && !target && remaining < 0.01) {
      dog.yaw = Math.atan2(dest.x - dog.x, dest.z - dog.z) + Math.sin(r.seconds * 5) * 0.6;
      continue;
    }
    const waypoint = g.waypoint(dog, dog, dest, r.seconds);
    dog.yaw = heading(g, dog, waypoint, 0.23);
    const speed = target || tree ? 3.85 : 1.9;
    const stride = Math.min(Math.max(0, remaining), speed * dt);
    const next = {
      x: dog.x + Math.sin(dog.yaw) * stride,
      z: Math.min(FRONT - 0.55, dog.z + Math.cos(dog.yaw) * stride),
    };
    if (stride && insideYard(g.garden.edge - 0.4, next) && !blocked(g, next, 0.2)) {
      Object.assign(dog, next);
      dog.speed = speed;
    }
    if (target && distance(dog, dest) < 1.08 && position(target).y < 1.55) {
      stagger(r, target, g.guards[i % g.guards.length].id, 1.05);
      dog.investigate = -1;
      dog.rest = r.seconds + 6;
    }
  }
  g.traps = g.traps.filter((trap) => {
    if (r.seconds >= trap.until) return false;
    const victim = nearest(g, r, trap, 0.85);
    if (!victim || !victim.pilot.grounded) return true;
    stagger(r, victim, trap.owner, 1.7);
    return false;
  });
  for (const guard of g.guards) {
    const shoe = guard.sandal;
    if (shoe) {
      shoe.x += Math.sin(shoe.yaw) * dt * 15;
      shoe.z += Math.cos(shoe.yaw) * dt * 15;
      if (r.seconds >= shoe.until || !insideYard(g.garden.edge, shoe) || blocked(g, shoe, 0.05)) guard.sandal = null;
      else {
        const hit = nearest(g, r, shoe, 0.72);
        if (hit && position(hit).y < 1.9) {
          stagger(r, hit, guard.id, 2);
          guard.sandal = null;
        }
      }
    }
    const keeper = r.fighters.find((f) => f.person.id === guard.id);
    if (g.winnerTeam || !keeper || keeper.out || r.seconds < keeper.health.stunnedUntil) continue;
    const p = position(keeper);
    const victim = nearest(g, r, p, 1.42);
    if (
      victim &&
      insideYard(g.garden.edge, p) &&
      Math.abs(position(victim).y - p.y) < 1.3 &&
      !blocked(g, { x: (p.x + position(victim).x) / 2, z: (p.z + position(victim).z) / 2 }, 0)
    ) {
      victim.out = { cause: "caught", by: guard.id };
    }
  }
}
