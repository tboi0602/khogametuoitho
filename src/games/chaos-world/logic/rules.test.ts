import { describe, expect, it } from "vitest";
import { idle, type World } from "./model";
import { height, mainFloor, weapons, width } from "./arena";
import { arenaIds, getArena } from "./arenas";
import { hit, moveBody } from "./forces";
import { resolveMelee } from "./melee";
import { stepItems } from "./items";
import { stepProjectiles } from "./projectiles";
import { makeBody, rig } from "./ragdoll";
import { kitFor, meleeFor } from "./weapon-kit";
import { rules } from "./rules";
import { defaults } from "./settings";

const setup = (count = 2, seed = 0) => rules.create({
  matchId: "test",
  players: Array.from({ length: count }, (_, seat) => ({ id: String(seat), name: "Player " + seat, seat })),
  settings: defaults, random: () => seed,
});

function resolveWindup(world: World) {
  rules.step(world, 1 / 60, 0);
  for (let frame = 0; frame < 30 && world.fighters[0].windup; frame++) rules.step(world, 1 / 60, 0);
}

function swingHammer(world: World, atHead: boolean, travel: number) {
  const [player, opponent] = world.fighters;
  const end = opponent.x - 23;
  const y = atHead ? opponent.points[rig.head].y - 3 : opponent.points[rig.hips].y + 3;
  player.weapon = "hammer";
  player.x = opponent.x - 100;
  player.points[rig.hand].x = end - meleeFor("hammer")!.reach;
  player.points[rig.hand].y = y;
  player.grip.angle = 0;
  player.grip.last = { x: end - travel, y };
  resolveMelee(world, player, 1 / 60);
}

describe("Chaos World", () => {
  it("starts practice and online fighters unarmed and replenishes loose weapons slowly", () => {
    for (const count of [1, 2, 16]) {
      const world = setup(count);
      expect(world.fighters.every(fighter => fighter.weapon === null)).toBe(true);
      expect(world.items).toHaveLength(2);
    }
    const world = setup();
    for (let frame = 0; frame < 19 * 60; frame++) rules.step(world, 1 / 60, 0);
    expect(world.items).toHaveLength(2);
    for (let frame = 0; frame < 60; frame++) rules.step(world, 1 / 60, 0);
    expect(world.items).toHaveLength(3);
    for (let frame = 0; frame < 40 * 60; frame++) rules.step(world, 1 / 60, 0);
    expect(world.items).toHaveLength(4);
  });

  it("selects different layouts and opening weapons by seed and repeats the same roll for the same seed", () => {
    const rounds = [0, 0.25, 0.5, 0.75].map(seed => setup(2, seed));
    expect(new Set(rounds.map(round => round.arenaId)).size).toBe(arenaIds.length);
    expect(new Set(rounds.map(round => round.items.map(item => item.weapon).join(","))).size).toBeGreaterThan(1);
    for (const round of rounds) {
      expect(round.items[0].weapon).not.toBe(round.items[1].weapon);
      expect(round.items[0].x + round.items[1].x).toBe(width);
    }
    const repeat = setup(2, 0.25);
    expect(repeat.arenaId).toBe(rounds[1].arenaId);
    expect(repeat.items).toEqual(rounds[1].items);
    for (let frame = 0; frame < 20 * 60; frame++) {
      rules.step(repeat, 1 / 60, 0);
      rules.step(rounds[1], 1 / 60, 0);
    }
    expect(repeat.items).toEqual(rounds[1].items);
  });

  it("collides with a platform only on the layout where it exists", () => {
    const body = { x: 300, y: 542, vx: 0, vy: 120, lock: 0 };
    expect(moveBody({ ...body }, 0.15, 5, getArena("overpass").platforms)).toBe(true);
    expect(moveBody({ ...body }, 0.15, 5, getArena("construction").platforms)).toBe(false);
  });

  it("validates input and runs a full roster without invalid joint coordinates", () => {
    expect(rules.parseAction({ ...idle, aimY: Infinity })).toBeNull();
    expect(rules.parseAction({ ...idle, move: 80 })?.move).toBe(1);
    const world = setup(16);
    for (let frame = 0; frame < 180; frame++) rules.step(world, 1 / 60, 0);
    expect(world.fighters).toHaveLength(16);
    expect(world.fighters.every(fighter => fighter.points.every(point => Number.isFinite(point.x) && Number.isFinite(point.y)))).toBe(true);
    expect(world.ended).toBe(false);
  });

  it("makes a mouse-driven sweep deal more damage with momentum or a head contact", () => {
    const world = setup();
    const [player, opponent] = world.fighters;
    opponent.weapon = "chicken";
    swingHammer(world, true, 40);
    expect(player.vx).toBeLessThan(0);
    expect(opponent.vx).toBeGreaterThan(0);
    expect(opponent.hp).toBeLessThan(100);
    expect(opponent.weapon).toBe("chicken");
    expect(world.flashes.find(flash => flash.kind === "hit")?.impact).toBeGreaterThan(0);
    const torso = setup();
    const soft = setup();
    swingHammer(torso, false, 40);
    swingHammer(soft, true, 6);
    expect(opponent.hp).toBeLessThan(torso.fighters[1].hp);
    expect(opponent.hp).toBeLessThan(soft.fighters[1].hp);
    const hp = opponent.hp;
    opponent.meleeRecovery = 0;
    for (let i = 0; i < 5; i++) resolveMelee(world, player, 1 / 60);
    expect(opponent.hp).toBe(hp);
  });

  it("gives a strong melee hit separation without taking a quarter of the target's health", () => {
    const world = setup();
    const [player, target] = world.fighters;
    const x = target.x;
    swingHammer(world, true, 40);
    expect(target.hp).toBeGreaterThanOrEqual(76);
    expect(target.vx).toBeGreaterThan(900);
    expect(target.vy).toBeLessThan(-260);
    expect(target.meleeRecovery).toBe(0.70);
    for (let frame = 0; frame < 24; frame++) {
      rules.apply(world, target.player.id, { ...idle, move: -1 }, 0);
      rules.step(world, 1 / 60, 0);
    }
    expect(target.x - x).toBeGreaterThan(275);
    expect(target.x - player.x).toBeGreaterThan(350);
    expect(target.hp).toBeGreaterThanOrEqual(76);
  });

  it("still launches a braced target from a light weapon contact", () => {
    const world = setup();
    const [, target] = world.fighters;
    target.grounded = true;
    target.input.brace = true;
    swingHammer(world, false, 6);
    expect(target.vx).toBeGreaterThan(400);
    expect(target.vy).toBeLessThan(-130);
    expect(target.hp).toBeGreaterThan(86);
  });

  it("keeps the enlarged arena symmetric and lets slower movement coast after release", () => {
    expect(mainFloor.w).toBeGreaterThan(2000);
    expect(mainFloor.x).toBe(width - mainFloor.x - mainFloor.w);
    const world = setup();
    const [player] = world.fighters;
    for (let frame = 0; frame < 33; frame++) {
      rules.apply(world, player.player.id, { ...idle, move: 1 }, 0);
      rules.step(world, 1 / 60, 0);
    }
    expect(player.vx).toBeGreaterThan(170);
    expect(player.vx).toBeLessThan(220);
    const x = player.x;
    rules.apply(world, player.player.id, idle, 0);
    for (let frame = 0; frame < 12; frame++) rules.step(world, 1 / 60, 0);
    expect(player.vx).toBeGreaterThan(100);
    expect(player.x - x).toBeGreaterThan(25);
  });

  it("keeps an eliminated player active as a ghost until the last survivor wins", () => {
    const world = setup(3);
    const [ghost, opponent, winner] = world.fighters;
    ghost.hp = 0;
    const item = world.items[0];
    item.x = ghost.x + 14;
    item.y = ghost.y;
    rules.apply(world, ghost.player.id, { ...idle, use: true }, 0);
    rules.step(world, 1 / 60, 0);
    expect(item.vx).toBeGreaterThan(0);
    expect(ghost.energy).toBeLessThan(100);
    expect(world.ended).toBe(false);
    opponent.y = height + 50;
    rules.step(world, 1 / 60, 0);
    expect(rules.getResult(world)?.standings.find(player => player.rank === 1)?.playerId).toBe(winner.player.id);
  });

  it("keeps accepting input and simulating the arena during the five-second rematch countdown", () => {
    const world = setup();
    const [winner, other] = world.fighters;
    other.y = height + 50;
    rules.step(world, 1 / 60, 0);
    expect(world.rematchIn).toBe(5);
    const clock = world.time;
    const x = winner.x;
    const storedResult = rules.getResult(world);
    winner.weapon = "hammer";
    expect(rules.apply(world, winner.player.id, { ...idle, move: 1, toss: true }, 0)).toBe(true);
    for (let frame = 0; frame < 12; frame++) rules.step(world, 1 / 60, 0);
    expect(winner.x).toBeGreaterThan(x);
    expect(world.items.some(item => item.owner === winner.player.id && item.thrown > 0)).toBe(true);
    expect(world.rematchIn).toBeCloseTo(4.8);
    expect(world.time).toBe(clock);
    for (let frame = 12; frame < 300; frame++) rules.step(world, 1 / 60, 0);
    expect(world.rematchIn).toBe(0);
    expect(rules.getResult(world)).toEqual(storedResult);
  });

  it("locks the result while post-round impacts can still move a fighter", () => {
    const world = setup();
    const [winner, other] = world.fighters;
    other.hp = 0;
    rules.step(world, 1 / 60, 0);
    const velocity = winner.vx;
    hit(world, winner, 1, 0, 250, 100);
    expect(winner.hp).toBe(100);
    expect(winner.vx).toBeGreaterThan(velocity);
    expect(world.hitStop).toBe(0);
    winner.y = height + 50;
    rules.step(world, 1 / 60, 0);
    expect(world.winner).toBe(winner.player.id);
  });

  it("routes a thrown weapon through the same portals as a fighter", () => {
    const world = setup();
    const item = world.items[0];
    Object.assign(item, { x: 250, y: 220, vx: 340, vy: 0, thrown: 0.8 });
    world.gates = [
      { owner: "0", side: 0, x: 250, y: 220, dx: 1, dy: 0 },
      { owner: "0", side: 1, x: 640, y: 220, dx: 0, dy: -1 },
    ];
    rules.step(world, 1 / 60, 0);
    expect(item.x).toBe(640);
    expect(item.vy).toBeLessThan(-300);
    expect(item.lock).toBeGreaterThan(0);
  });

  it("pushes on a thrown weapon's first contact and emits a tinted effect at the impact point", () => {
    const world = setup();
    const [thrower, target] = world.fighters;
    const item = world.items[0];
    Object.assign(item, {
      weapon: "hammer", owner: thrower.player.id, x: target.x - 75, y: target.points[rig.chest].y,
      vx: 800, vy: 0, thrown: 0.8,
    });
    stepItems(world, 0.12);
    expect(target.vx).toBeGreaterThan(0);
    expect(item.thrown).toBe(0);
    const flash = world.flashes.find(effect => effect.kind === "hit");
    expect(flash?.impact).toBeGreaterThan(0);
    expect(flash?.color).toBe(kitFor("hammer").tint);
    expect(flash?.x).toBe(item.x);
    expect(flash?.x).toBeLessThan(target.x);
    const hp = target.hp;
    stepItems(world, 1 / 60);
    expect(target.hp).toBe(hp);
  });

  it("fires physical projectiles only for ranged weapons, without instantaneous damage", () => {
    for (const weapon of [null, ...weapons]) {
      const world = setup();
      const [player, opponent] = world.fighters;
      player.weapon = weapon;
      rules.apply(world, player.player.id, { ...idle, attack: true }, 0);
      rules.step(world, 1 / 60, 0);
      expect(opponent.hp, String(weapon)).toBe(100);
      expect(world.projectiles, String(weapon)).toHaveLength(meleeFor(weapon) ? 0 : 1);
    }
  });

  it("lets bullets fall, inherit velocity, and terminate at the first body or platform", () => {
    const world = setup();
    const [shooter, target] = world.fighters;
    shooter.weapon = "magnet";
    shooter.vx = 160;
    rules.apply(world, shooter.player.id, { ...idle, attack: true }, 0);
    rules.step(world, 1 / 60, 0);
    const shot = world.projectiles[0];
    expect(shot.vx).toBeGreaterThan(390);
    const y = shot.y;
    stepProjectiles(world, 0.1);
    expect(shot.y).toBeGreaterThan(y);
    Object.assign(shot, { x: target.x - 42, y: target.points[rig.chest].y, vx: 440, vy: -24 });
    stepProjectiles(world, 0.085);
    expect(world.projectiles).toHaveLength(0);
    expect(target.hp).toBeLessThan(100);
    expect(target.vx).toBeGreaterThan(0);
    target.y = 701;
    target.points = makeBody(target.x, target.y);
    world.projectiles.push({ ...shot, x: target.x, y: 610, vx: 0, vy: 470 });
    const hp = target.hp;
    stepProjectiles(world, 0.15);
    expect(world.projectiles).toHaveLength(0);
    expect(target.hp).toBe(hp);
  });

  it("casts a skill during the tail of the main attack and enforces its own cooldown", () => {
    const world = setup();
    const [player] = world.fighters;
    player.weapon = "vortex";
    player.cooldown = 0.45;
    rules.apply(world, player.player.id, { ...idle, special: true }, 0);
    rules.step(world, 1 / 60, 0);
    expect(world.vortices).toHaveLength(0);
    expect(player.windup?.weapon).toBe("vortex");
    resolveWindup(world);
    expect(world.vortices).toHaveLength(1);
    expect(player.skillCooldown).toBe(kitFor("vortex").cooldown);
    expect(world.flashes.some(flash => flash.kind === "vortex" && flash.strong)).toBe(true);
    const nextEffect = world.nextEffect;
    rules.apply(world, player.player.id, idle, 0);
    rules.apply(world, player.player.id, { ...idle, special: true, aimX: -1 }, 0);
    rules.step(world, 1 / 60, 0);
    expect(world.nextEffect).toBe(nextEffect);
  });

  it("swaps one item in place and prevents picking back up the previous weapon immediately", () => {
    const world = setup();
    const [player] = world.fighters;
    const item = world.items[0];
    item.weapon = "hammer";
    player.weapon = "chicken";
    item.x = player.x + 15;
    item.y = player.y + 12;
    const before = world.items.length;
    rules.apply(world, player.player.id, { ...idle, use: true }, 0);
    rules.step(world, 1 / 60, 0);
    expect(player.weapon).toBe("hammer");
    expect(world.items.length).toBe(before);
    expect(item.weapon).toBe("chicken");
    expect(world.items.filter(candidate => candidate.id === item.id)).toHaveLength(1);
    rules.apply(world, player.player.id, idle, 0);
    rules.apply(world, player.player.id, { ...idle, use: true }, 0);
    rules.step(world, 1 / 60, 0);
    expect(player.weapon).toBe("hammer");
  });

  it("ends a duel when repeated valid blows deplete the opponent's HP", () => {
    const world = setup();
    const [player, opponent] = world.fighters;
    for (let strike = 0; strike < 6 && opponent.hp > 0; strike++) {
      opponent.vx = opponent.vy = 0;
      opponent.meleeRecovery = 0;
      player.grip.contacts = [];
      swingHammer(world, true, 40);
    }
    world.hitStop = 0;
    rules.step(world, 1 / 60, 0);
    expect(opponent.hp).toBe(0);
    expect(world.ended).toBe(true);
    expect(world.winner).toBe(player.player.id);
    expect(world.flashes.some(flash => flash.kind === "ko")).toBe(true);
  });

  it("makes bracing diminish the same kick without dropping the held weapon", () => {
    const loose = setup();
    const grounded = setup();
    const [unbraced] = loose.fighters;
    const [braced] = grounded.fighters;
    unbraced.grounded = braced.grounded = true;
    unbraced.weapon = braced.weapon = "hammer";
    braced.input.brace = true;
    hit(loose, unbraced, 1, 0, 250, 18);
    hit(grounded, braced, 1, 0, 250, 18);
    expect(braced.vx).toBeLessThan(unbraced.vx);
    expect(braced.spin).toBeLessThan(unbraced.spin);
    expect(braced.weapon).toBe(unbraced.weapon);
  });
});
