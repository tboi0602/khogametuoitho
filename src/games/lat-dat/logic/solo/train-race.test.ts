import { afterEach, beforeAll, expect, it } from "vitest";
import { initPhysics, RAPIER, solidQueryGroups } from "../physics";
import { v3 } from "../math";
import { placeRagdoll } from "../ragdoll/body";
import { acquire, held, spawnWeapon, updateWeapons } from "./handling";
import { releaseGrip } from "../ragdoll/grab";
import { CARS, CAR_LENGTH, CAR_SPACING, ENGINE_Z, HEAP, inTender, JOURNEY, LOOSE_COAL, REVIVE, STORE_Z, supplies } from "./maps/train";
import { markAway } from "./round";
import { soloRules, type SoloState } from "./rules";
import { soloView } from "./snapshot";
import { STUN, heldPassenger, trainStrike } from "./train-combat";
import { stepJourney } from "./train-race";

beforeAll(() => initPhysics());
let s: SoloState;
afterEach(() => s.game.world.free());

function start(count = 2, train?: {duration:number; revive:number}) {
  s = soloRules.create({
    matchId: "train",
    settings: { mode: "solo", target: 3, maxHp: 200, map: "coal-express", train },
    random: () => 0.4,
    players: Array.from({ length: count }, (_, seat) => ({ id: "p" + seat, name: "Bạn " + seat, seat })),
  });
  for (const p of s.people) soloRules.apply(s, p.id, { type: "ready", round: 1 }, 0);
  advance(180);
  expect(s.game.phase).toBe("fight");
  return s.game;
}

function advance(steps = 1) {
  for (let i = 0; i < steps; i++) soloRules.step(s, 1 / 60, i);
}

function takeSupply(index: number) {
  const r = s.game, f = r.fighters[0];
  const {x,z} = r.racks[index].at;
  placeRagdoll(f.doll, v3(x - Math.sign(x)*0.98, 0.05, z), Math.sign(x)*Math.PI/2);
  f.pilot.input.yaw = Math.sign(x)*Math.PI/2;
  f.pilot.facing = f.pilot.input.yaw;
  f.pilot.input.left = true;
  r.world.step();
  acquire(r, f, "L");
  expect(held(r, f, "L")?.kind).toBe(supplies[index].kind);
  return held(r, f, "L")!;
}

function takeCoal() {
  const r = s.game, f = r.fighters[0];
  placeRagdoll(f.doll, v3(0, 0.05, HEAP.z + HEAP.zRadius + 0.64), Math.PI);
  f.pilot.input.yaw = f.pilot.facing = Math.PI;
  f.pilot.input.left = true;
  r.world.step();
  acquire(r, f, "L");
  const w = held(r, f, "L");
  expect(w?.kind).toBe("coal");
  return w!;
}

it("spawns ten players on the flatcar, leaving both jumps open across the full width", () => {
  const r = start(10);
  advance(2);
  expect(r.fighters).toHaveLength(10);
  expect(r.racks.map(slot => slot.kind)).toEqual(supplies.map(p => p.kind));
  const below = (x: number, z: number) => r.world.castRay(
    new RAPIER.Ray(v3(x, 0.25, z), v3(0,-1,0)), 1, true, undefined, solidQueryGroups,
  );
  for (const [x,,z] of s.arena.starts) expect(below(x,z)).toBeTruthy();
  expect(r.racks.map(slot => slot.kind)).toEqual(["shovel", "shovel"]);
  expect(r.weapons).toHaveLength(LOOSE_COAL);
  expect(r.weapons.every(w => w.kind === "coal" && inTender(w.body.translation()))).toBe(true);
  for (const z of [STORE_Z/2,-STORE_Z/2]) {
    expect(below(0,z)).toBeNull();
    expect(below(4,z)).toBeNull();
  }
});

it.each([false, true])("requires jumping in both directions, including when sprinting (%s)", sprint => {
  const r = start();
  for (const [index, f] of r.fighters.entries()) {
    const yaw = index ? Math.PI : 0;
    placeRagdoll(f.doll, v3(index ? 1 : -1, 0.05, 0), yaw);
    f.pilot.facing = yaw;
    Object.assign(f.pilot.input, { yaw, mz: 1, sprint });
  }
  advance(190);
  expect(r.fighters.map(f => f.out?.cause)).toEqual(["fall", "fall"]);
});

it("can walk through the open mouth before the grate eliminates the player", () => {
  const r = start();
  const f = r.fighters[0];
  placeRagdoll(f.doll, v3(0, 0.05, ENGINE_Z - 2), 0);
  f.pilot.facing = 0;
  Object.assign(f.pilot.input, { yaw: 0, mz: 1 });
  let passedThreshold = false;
  for (let i = 0; i < 160 && !f.out; i++) {
    advance();
    if (!f.out && f.doll.part("pelvis").translation().z > ENGINE_Z + 0.5) passedThreshold = true;
  }
  expect(passedThreshold).toBe(true);
  expect(f.out?.cause).toBe("furnace");
});

it("carries coal across both jumps, throws it into the engine and replenishes the tender", () => {
  const r = start();
  const f = r.fighters[0];
  const coal = takeCoal();
  const input = f.pilot.input;
  input.yaw = 0;
  advance(40);
  input.mz = 1;
  const pos = () => f.doll.part("pelvis").translation();
  for (const z of CARS.slice(0, 2)) {
    const edge = z + CAR_LENGTH / 2;
    for (let i = 0; i < 220 && !f.out && pos().z < edge - 0.64; i++) {
      input.yaw = Math.max(-0.29, Math.min(0.29, -pos().x * 0.26));
      advance();
    }
    expect(f.out).toBeNull();
    expect(pos().z).toBeGreaterThan(edge - 0.65);
    input.yaw = 0;
    input.jump = true;
    advance(4);
    input.jump = false;
    advance(40);
    expect(f.out).toBeNull();
    expect(pos().z).toBeGreaterThan(edge + 1.8);
    expect(held(r, f, "L")?.kind).toBe("coal");
  }
  input.mz = 0;
  advance(26);
  soloRules.apply(s, "p0", { type: "throw", round: 1, seq: 1 }, 0);
  expect(held(r, f, "L")).toBeFalsy();
  advance(65);
  expect(soloView(s).scores.map(p => p.coal)).toEqual([1,0]);
  expect(r.weapons).not.toContain(coal);
  expect(r.weapons.filter(w => inTender(w.body.translation()))).toHaveLength(LOOSE_COAL);
}, 15000);

it("keeps a shovel in play until it leaves the train and then returns it to its crate", () => {
  const r = start();
  const index = supplies.findIndex(p => p.kind === "shovel");
  const shovel = takeSupply(index);
  advance(3);
  expect(r.racks[index].kind).toBeNull();
  soloRules.apply(s, "p0", { type: "throw", round: 1, seq: 1 }, 0);
  shovel.body.setTranslation(v3(6, -3, 0), true);
  advance(2);
  expect(r.weapons).not.toContain(shovel);
  expect(r.racks[index].kind).toBe("shovel");
});

it("lets the player scoop directly from the mound when loose lumps are out of reach", () => {
  const r = start();
  for (const [i, w] of r.weapons.entries()) w.body.setTranslation(v3(-4 + i * 0.45, 0.3, STORE_Z - 4.6), true);
  const w = takeCoal();
  expect(w.owner).toBe("p0");
  expect(r.weapons).toHaveLength(LOOSE_COAL + 1);
  expect(r.racks).toHaveLength(2);
});

it("consumes carried coal once and ignores missed, abandoned or non-coal items", () => {
  const r = start();
  const w = takeCoal();
  placeRagdoll(r.fighters[0].doll, v3(0, 0.05, ENGINE_Z - 0.5), 0);
  r.fighters[0].pilot.grounded = true;
  w.body.setTranslation(v3(2.5,1,ENGINE_Z + 0.45), true);
  stepJourney(r);
  expect(r.train!.points.size).toBe(0);
  w.body.setTranslation(v3(0,1,ENGINE_Z + 0.45), true);
  stepJourney(r);
  expect(held(r, r.fighters[0], "L")).toBeFalsy();
  for (const kind of ["coal","shovel"] as const) {
    const other = spawnWeapon(r.world, ++r.nextId, kind, v3(0,1,ENGINE_Z + 0.5));
    other.source = "p1";
    other.thrownUntil = kind === "coal" ? 0 : 3;
    r.weapons.push(other);
  }
  r.seconds = 1;
  stepJourney(r);
  expect(soloView(s).scores.map(p => p.coal)).toEqual([1,0]);
  expect(r.train!.delivery?.id).toBe("p0");
});

it("lets an empty-handed player shove an opponent overboard, and limits repeat shoves", () => {
  const r = start();
  const [a,b] = r.fighters;
  placeRagdoll(a.doll, v3(3.6,0.05,0), Math.PI/2);
  placeRagdoll(b.doll, v3(4.65,0.05,0), 0);
  a.pilot.input.yaw = Math.PI/2;
  soloRules.apply(s,"p0",{type:"throw",round:1,seq:1},0);
  expect(b.health.hp).toBe(0);
  b.health.immuneUntil = 0;
  soloRules.apply(s,"p0",{type:"throw",round:1,seq:2},0);
  expect(b.health.hp).toBe(0);
  advance(120);
  expect(b.out).toMatchObject({cause:"fall", by:"p0"});
  expect(a.person.kills).toBe(1);
  expect(r.train!.points.size).toBe(0);
  expect(r.phase).toBe("fight");
});

it("ignores HP, eliminates deep in the furnace or below the train and revives after ten seconds", () => {
  const r = start();
  const [a,b] = r.fighters;
  r.train!.points.set("p0",2);
  placeRagdoll(a.doll, v3(0,0.05,ENGINE_Z+0.55),0);
  advance(2);
  expect(a.out).toBeNull();
  placeRagdoll(a.doll, v3(0,0.05,ENGINE_Z+2.2),0);
  placeRagdoll(b.doll, v3(0,-6,0), 0);
  advance();
  expect(a.out?.cause).toBe("furnace");
  expect(b.out?.cause).toBe("fall");
  expect(r.phase).toBe("fight");
  markAway(r,s.people,["p1"]);
  r.seconds += REVIVE - 0.01;
  stepJourney(r);
  expect(a.out).toBeTruthy();
  r.seconds += 0.01;
  stepJourney(r);
  expect(a.out).toBeNull();
  expect(a.health.hp).toBe(0);
  expect(b.out).toBeTruthy();
  markAway(r,s.people,[]);
  advance();
  expect(b.out).toBeNull();
  expect(soloView(s).scores[0]).toMatchObject({coal:2,deaths:1});
});

it("starts a fresh trip after waiting at the station for the other player to reconnect", () => {
  const r = start();
  r.train!.points.set("p1", 3);
  r.fighters[0].person.kills = 1;
  markAway(r, s.people, ["p1"]);
  r.seconds = JOURNEY - 1/60;
  advance(481);
  expect(r.phase).toBe("waiting");
  markAway(r, s.people, []);
  advance();
  expect(s.round).toBe(2);
  expect(soloView(s).scores.every(p => !p.kills && !p.coal)).toBe(true);
});

it("rolls coal down the pile and replenishes missing lumps without expiring the stock", () => {
  const r = start();
  const initial = r.weapons.map(w => w.body.translation());
  advance(100);
  const moved = r.weapons.filter((w, i) => {
    const p = w.body.translation();
    return Math.hypot(p.x - initial[i].x, p.z - initial[i].z) > 0.4;
  });
  expect(moved.length).toBeGreaterThan(LOOSE_COAL / 2);
  const lost = r.weapons[0];
  lost.body.setTranslation(v3(0, 0.3, 1), true);
  stepJourney(r);
  expect(r.weapons).toHaveLength(LOOSE_COAL + 1);
  r.seconds = 15;
  stepJourney(r);
  expect(r.weapons).not.toContain(lost);
  expect(r.weapons).toHaveLength(LOOSE_COAL);
});

it.each([
  ["throw", 0, true, 0],
  ["throw", CAR_LENGTH / 2, true, 0],
  ["throw", CAR_SPACING / 2, false, 0],
  ["throw", CAR_SPACING, false, 0],
  ["throw", CAR_SPACING, true, 1],
  ["release", 0, true, 0],
  ["release", CAR_SPACING, true, 1],
] as const)("checks the car at %s time (z=%s grounded=%s) even if the player moves", (action, z, grounded, score) => {
  const r = start(), f = r.fighters[0], w = takeCoal();
  placeRagdoll(f.doll, v3(0, 0.05, z), 0);
  f.pilot.grounded = grounded;
  if (action === "throw") soloRules.apply(s, "p0", { type: "throw", round: 1, seq: 1 }, 0);
  else {
    releaseGrip(r.world, f.pilot, "L");
    updateWeapons(r, 0);
  }
  expect(w.owner).toBe("");
  placeRagdoll(f.doll, v3(0, 0.05, score ? 0 : CAR_SPACING), 0);
  f.pilot.grounded = true;
  w.body.setTranslation(v3(0, 1, ENGINE_Z + 0.45), true);
  r.seconds = 0.35;
  stepJourney(r);
  expect(r.weapons).not.toContain(w);
  expect(soloView(s).scores[0].coal).toBe(score);
  expect(!!r.train!.delivery).toBe(!!score);
});

it.each([true,false])("ranks by coal on arrival, freezes results and resets the next journey (tie %s)", tie => {
  const r = start(3);
  r.train!.points.set("p1",2);
  r.train!.points.set("p0",tie ? 2 : 1);
  r.fighters[2].person.kills = 9;
  r.seconds = JOURNEY - 1/60;
  advance();
  expect(r.phase).toBe("done");
  expect(r.winner).toBe(tie ? "" : "p1");
  expect(soloRules.getResult(s)?.standings.map(p => p.rank)).toEqual([tie ? 1 : 2, 1, 3]);
  advance(480);
  expect(s.round).toBe(2);
  expect(s.game.train!.points.size).toBe(0);
  expect(soloView(s).scores.every(p => !p.kills && !p.coal)).toBe(true);
});

it("keeps controls and coal physics live after arrival without changing the result", () => {
  const r = start();
  const [player, passenger] = r.fighters;
  r.train!.points.set("p1", 1);
  placeRagdoll(passenger.doll, v3(0, -5, 0), 0);
  r.seconds = JOURNEY - 1 / 60;
  advance();
  expect(r.phase).toBe("done");
  expect(passenger.out).toBeNull();
  const final = soloRules.getResult(s);
  const coal = spawnWeapon(r.world, ++r.nextId, "coal", v3(0, 1, ENGINE_Z + 0.45));
  coal.source = "p0";
  coal.fromEngine = true;
  coal.thrownUntil = r.seconds + 5;
  r.weapons.push(coal);
  placeRagdoll(player.doll, v3(0, 0.05, 0), 0);
  expect(soloRules.apply(s, "p0", {
    type: "input", mx: 0, mz: 1, yaw: 0, pitch: 0, l: false, r: false, j: false, seq: 1, round: 1,
  }, 0)).toBe(true);
  advance(45);
  expect(player.doll.part("pelvis").translation().z).toBeGreaterThan(0.5);
  expect(r.seconds).toBeGreaterThan(JOURNEY);
  expect(r.remaining).toBeCloseTo(7.25);
  expect(r.weapons).not.toContain(coal);
  expect(r.train!.delivery).toBeNull();
  expect(r.winner).toBe("p1");
  expect(soloRules.getResult(s)).toEqual(final);
});

it.each(["coal", "shovel"] as const)("a moving %s stuns without HP and disables escape", kind => {
  const r = start();
  const [, b] = r.fighters;
  placeRagdoll(b.doll, v3(0, 0.05, 1.9), 0);
  const w = spawnWeapon(r.world, ++r.nextId, kind, v3(0, 1.08, -0.5));
  w.source = "p0";
  w.thrownUntil = 2.5;
  w.launched = true;
  w.body.setLinvel(v3(0, 1.5, 13), true);
  r.weapons.push(w);
  advance(18);
  expect(b.health.stunnedUntil).toBeGreaterThan(STUN[kind]);
  expect(STUN.shovel).toBeGreaterThan(STUN.coal);
  expect(soloView(s).fighters[1].stunned).toBe(true);
  expect(r.hits[0].amount).toBe(0);
  expect(soloRules.apply(s,"p1",{type:"escape",round:1},0)).toBe(false);
  advance(Math.ceil(STUN[kind] * 60));
  expect(b.out).toBeNull();
  expect(soloView(s).fighters[1].stunned).toBe(false);
});

it("ignores dropped coal, allows shovel swings and applies a thrown tool only once", () => {
  const r = start();
  const [, b] = r.fighters;
  const coal = spawnWeapon(r.world, 1, "coal", v3());
  coal.source = "p0";
  trainStrike(r, b, coal, v3());
  expect(b.health.stunnedUntil).toBe(0);
  const shovel = spawnWeapon(r.world, 2, "shovel", v3());
  shovel.source = shovel.owner = "p0";
  trainStrike(r, b, shovel, v3());
  expect(b.health.stunnedUntil).toBe(STUN.shovel);
  r.seconds = 4;
  shovel.owner = "";
  shovel.launched = true;
  trainStrike(r, b, shovel, v3());
  r.seconds = 5;
  trainStrike(r, b, shovel, v3());
  expect(b.health.stunnedUntil).toBe(4 + STUN.shovel);
});

it("grabs a stunned passenger and throws them off the side with F", () => {
  const r = start();
  const [a,b] = r.fighters;
  placeRagdoll(a.doll, v3(1.6,0.04,2.4), Math.PI/2);
  placeRagdoll(b.doll, v3(2.45,0.04,2.4), 0);
  a.pilot.input.yaw = a.pilot.facing = Math.PI/2;
  b.health.stunnedUntil = 3;
  a.pilot.input.left = a.pilot.input.right = true;
  for (let i=0; i<45 && !heldPassenger(r,a); i++) advance();
  expect(heldPassenger(r,a)?.person.id).toBe("p1");
  expect(soloView(s).fighters[0].passenger).toBe(true);
  soloRules.apply(s,"p0",{type:"throw",round:1,seq:1},0);
  expect(heldPassenger(r,a)).toBeUndefined();
  expect(soloView(s).fighters[0].passenger).toBeUndefined();
  advance(100);
  expect(b.out).toMatchObject({cause:"fall", by:"p0"});
});

it("uses the configured train clock and revival delay on every trip", () => {
  const settings = { duration: 94, revive: 4 };
  const r = start(2, settings);
  expect(soloView(s).trainSettings).toEqual(settings);
  const f = r.fighters[0];
  placeRagdoll(f.doll, v3(0,-6,0), 0);
  advance();
  expect(f.out?.cause).toBe("fall");
  r.seconds += 3.99;
  stepJourney(r);
  expect(f.out).toBeTruthy();
  r.seconds += .01;
  stepJourney(r);
  expect(f.out).toBeNull();
  r.seconds = 94 - 1/60;
  advance();
  expect(r.phase).toBe("done");
  advance(481);
  expect(s.game.train?.settings).toEqual(settings);
});
