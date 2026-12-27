import { insideYard } from "../maps/orchard-fence";
import { dogStarts } from "../maps/orchard-planting";
import { BEAM_ANGLE, BEAM_LENGTH, RUSTLE_SECONDS, distance, fruitAt, nearHome, type Garden } from "../maps/orchard";
import { forward, v3, type V3 } from "../../math";
import { RAPIER, solidQueryGroups, type World } from "../../physics";
import { createCoop } from "./coop";
import { patrolRoutes } from "./patrol-route";
import { handPoint } from "../../ragdoll/arms";
import type { Fighter, Participant, Round } from "../round";

export const botKeeper = (id: string) => /^dummy-[1-9]$/.test(id);
export function newOrchard(people: Participant[], random: () => number, garden: Garden, world: World) {
  const active = people.filter((p) => !p.away);
  const count = Math.min(garden.settings.keepers, Math.max(1, active.length - 1));
  const guards = Array.from({ length: Math.min(active.length, count) }, () => {
    const bot = active.findIndex((p) => botKeeper(p.id));
    const [person] = active.splice(bot < 0 ? Math.floor(random() * active.length) : bot, 1);
    if (bot >= 0)
      person.look = { ...person.look, skin: person.seat % 5, shirt: 22, pants: 11, style: 1, hat: 2, face: 2 };
    return {
      id: person.id,
      nextThrow: 0,
      nextTrap: 0,
      sandal: null as { x: number; z: number; yaw: number; until: number } | null,
      beam: null as { x: number; z: number; yaw: number } | null,
    };
  });
  return {
    garden,
    waypoint: patrolRoutes(garden),
    coop: createCoop(world),
    guards,
    score: 0,
    winnerTeam: null as "thieves" | "neighbors" | null,
    bags: new Map(people.map((p) => [p.id, { hands: [0, 0], hidden: false }])),
    // Each fruit has a unique positive number. It can be on a tree, held, dropped, or regrowing.
    fruit: garden.trees.flatMap((tree) =>
      Array.from({ length: 4 }, (_, slot) => ({
        ...fruitAt(tree, slot),
        value: tree.gold ? 3 : 1,
        refill: 0,
      })),
    ),
    stock: garden.trees.map(() => 15),
    rustles: new Map<number, number>(),
    loose: [] as (V3 & { fruit: number; owner: string; at: number })[],
    shove: new Map<string, number>(),
    dogs: dogStarts(garden.edge)
      .slice(0, garden.settings.dogs)
      .map(([x, z]) => ({ x, z, yaw: 0, speed: 0, target: "", rest: 0, investigate: -1, until: 0 })),
    traps: [] as { x: number; z: number; until: number; owner: string }[],
    delivery: null as { id: string; points: number; time: number } | null,
    swept: false,
  };
}
export type Orchard = ReturnType<typeof newOrchard>;
export const position = (f: Fighter) => f.doll.part("pelvis").translation();
export const guardFor = (g: Orchard, id: string) => g.guards.find((k) => k.id === id);
export const handValues = (g: Orchard, id: string) => g.bags.get(id)!.hands.map((n) => g.fruit[n - 1]?.value ?? 0);
export const freeHand = (g: Orchard, f: Fighter) =>
  g.bags
    .get(f.person.id)!
    .hands.findIndex(
      (n, i) => !n && !(i === 0 ? f.pilot.input.left : f.pilot.input.right) && !f.pilot.grips[i === 0 ? "L" : "R"],
    );

export function dropFruit(r: Round, g: Orchard, f: Fighter, only?: number) {
  const hands = g.bags.get(f.person.id)!.hands;
  for (const [i, fruit] of hands.entries()) {
    if (!fruit || (only !== undefined && only !== i)) continue;
    hands[i] = 0;
    const p = position(f);
    const hand = handPoint(f.doll, i === 0 ? "L" : "R");
    let x = p.x + (hand.x - p.x) * 0.75,
      z = p.z + (hand.z - p.z) * 0.75;
    const from = Math.max(p.y + 0.18, hand.y);
    const ground = r.world.castRay(
      new RAPIER.Ray(v3(x, from, z), v3(0, -1, 0)),
      6,
      true,
      undefined,
      solidQueryGroups,
    );
    let y = 0.22;
    if (ground && ground.timeOfImpact > 0) y += from - ground.timeOfImpact;
    else if (!ground || p.y < 0) {
      // Fruit floating in deep water washes onto the nearest accessible bank.
      z = z > 16 ? 19.55 : z < 10 ? 7.55 : 12.45;
      x = Math.max(-g.garden.settings.width / 2 + 1, Math.min(g.garden.settings.width / 2 - 1, x));
    } else {
      x = p.x;
      z = p.z;
      y = Math.max(0.22, p.y - 0.44);
    }
    g.loose.push({ x, y, z, fruit, owner: f.person.id, at: r.seconds });
  }
}

function revealed(r: Round, g: Orchard, p: V3) {
  return g.guards.some(({ beam }) => {
    if (!beam) return false;
    const d = distance(beam, p);
    if (d > BEAM_LENGTH) return false;
    if (d < 0.12) return true;
    const dir = v3((p.x - beam.x) / d, 0, (p.z - beam.z) / d);
    const aim = forward(beam.yaw);
    if (aim.x * dir.x + aim.z * dir.z < Math.cos(BEAM_ANGLE)) return false;
    return !r.world.castRay(new RAPIER.Ray(v3(beam.x, 1.1, beam.z), dir), d, true, undefined, solidQueryGroups);
  });
}

// Remember the noisy tree, never the picker's identity or escape route.
function rustle(g: Orchard, tree: number, seconds: number) {
  g.rustles.set(tree, seconds);
  for (const dog of g.dogs) {
    if (dog.rest > seconds || distance(dog, g.garden.trees[tree]) > 16) continue;
    dog.investigate = tree;
    dog.until = seconds + 6;
  }
}

function collect(r: Round, g: Orchard, f: Fighter, p: V3) {
  const hands = g.bags.get(f.person.id)!.hands;
  let slot = freeHand(g, f);
  if (slot < 0) return;
  const palms = [handPoint(f.doll, "L"), handPoint(f.doll, "R")];
  const touches = (a: V3) =>
    (distance(a, p) < 0.71 && a.y >= p.y - 0.85 && a.y <= p.y + 1.31) ||
    palms.some((b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 0.48);
  for (let i = g.loose.length - 1; i >= 0; i--) {
    const a = g.loose[i];
    if (a.owner === f.person.id) {
      if (distance(a, p) > 0.95 && r.seconds - a.at > 0.3) a.owner = "";
      continue;
    }
    if (!touches(a)) continue;
    hands[slot] = a.fruit;
    g.loose.splice(i, 1);
    slot = freeHand(g, f);
    if (slot < 0) return;
  }
  for (const [j, tree] of g.garden.trees.entries()) {
    if (!g.stock[j] || distance(tree, p) > 3.3) continue;
    for (let i = 0; i < 4; i++) {
      const index = j * 4 + i;
      if (!(g.stock[j] & (1 << i)) || !touches(g.fruit[index])) continue;
      g.stock[j] &= ~(1 << i);
      hands[slot] = index + 1;
      rustle(g, j, r.seconds);
      slot = freeHand(g, f);
      if (slot < 0) return;
    }
  }
}

export function harvest(r: Round, g: Orchard) {
  for (const [index, at] of g.rustles) if (r.seconds - at >= RUSTLE_SECONDS) g.rustles.delete(index);
  for (const k of g.guards) {
    const guard = r.fighters.find((f) => f.person.id === k.id);
    k.beam = null;
    if (guard && !guard.out && guard.pilot.input.right && r.seconds >= guard.health.stunnedUntil) {
      const { x, z } = position(guard);
      if (insideYard(g.garden.edge, { x, z })) k.beam = { x, z, yaw: guard.pilot.input.yaw };
    }
  }
  g.fruit.forEach((a, i) => {
    if (a.refill && r.seconds >= a.refill) {
      g.stock[i >> 2] |= 1 << i % 4;
      a.refill = 0;
    }
  });
  for (const f of r.fighters) {
    const id = f.person.id;
    if (guardFor(g, id) || f.out) continue;
    const bag = g.bags.get(id)!;
    const p = position(f);
    const input = f.pilot.input;
    const active = !f.person.away && r.seconds >= f.health.stunnedUntil && f.pilot.recovery.phase !== "fallen";
    bag.hidden =
      active &&
      !!input.crouch &&
      !input.left &&
      !input.right &&
      f.pilot.grounded &&
      g.garden.hedges.some(([x, z]) => distance(p, { x, z }) < 1.55) &&
      !revealed(r, g, p);
    if (!active || p.y < 0) {
      dropFruit(r, g, f);
      continue;
    }
    collect(r, g, f, p);
    if (!g.winnerTeam && nearHome(p) && f.pilot.grounded && bag.hands.some(Boolean)) {
      const points = handValues(g, id).reduce((sum, value) => sum + value, 0);
      g.score += points;
      g.delivery = { id, points, time: r.seconds };
      for (const n of bag.hands) if (n) g.fruit[n - 1].refill = r.seconds + 10;
      bag.hands.fill(0);
    }
  }
}
export function trespassing(g: Orchard, f: Fighter) {
  return (
    !f.out &&
    !f.person.away &&
    !guardFor(g, f.person.id) &&
    insideYard(g.garden.edge, position(f)) &&
    !g.bags.get(f.person.id)!.hidden
  );
}
