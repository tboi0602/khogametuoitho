import { afterEach, beforeAll, expect, it } from "vitest";
import { initPhysics } from "../../physics";
import { v3 } from "../../math";
import { placeRagdoll } from "../../ragdoll/body";
import { handPoint } from "../../ragdoll/arms";
import { soloRules, type SoloState } from "../rules";
import { soloView } from "../snapshot";
import { markAway } from "../round";
import { COOP, HOME, BOATS, FARMHOUSE, distance, orchardArena } from "../maps/orchard";
import { DOOR_Z, coopPlaces, doorX } from "../maps/orchard-coop";
import { FENCE_HEIGHT, FRONT } from "../maps/orchard-fence";
import { gardenSettings, type GardenSettings } from "./settings";
import { position, handValues } from "./harvest";

let state: SoloState;
beforeAll(() => initPhysics());
afterEach(() => state.game.world.free());

function tick(n = 1) {
  for (let i = 0; i < n; i++) soloRules.step(state, 1 / 60, i);
}

function start(count = 3, local = false, rules: Partial<GardenSettings> = {}) {
  state = soloRules.create({
    matchId: "garden",
    settings: { mode: "solo", map: "mango-orchard", maxHp: 200, target: 3, orchard: gardenSettings(rules) },
    players: Array.from({ length: count }, (_, seat) => ({
      name: "Bạn " + seat,
      seat,
      id: local && seat > 0 ? "dummy-" + seat : "p" + seat,
    })),
    random: () => 0.01,
  });
  for (const p of state.people) soloRules.apply(state, p.id, { type: "ready", round: 1 }, 0);
  tick(180);
  expect(state.game.phase).toBe("fight");
  return state.game.orchard!;
}

function put(index: number, x: number, z: number, y = 0.05, yaw = Math.PI) {
  const f = state.game.fighters[index];
  placeRagdoll(f.doll, v3(x, y, z), yaw);
  f.pilot.input.yaw = f.pilot.facing = yaw;
  return f;
}

it("draws a single keeper, excludes HP and weapons, and starts all ten players on land", () => {
  const g = start(10);
  tick(12);
  expect(g.guards[0].id).toBe("p0");
  expect(state.game.racks).toHaveLength(0);
  expect(state.game.maxHp).toBe(0);
  expect(state.game.fighters.every((f) => !f.out && f.pilot.grounded)).toBe(true);
  expect(position(state.game.fighters[0]).z).toBeLessThan(0);
  const view = soloView(state, "p4");
  expect(new TextEncoder().encode(JSON.stringify(view)).length).toBeLessThan(15000);
  expect(view.fighters.filter((f) => f.hidden !== undefined).map((f) => f.id)).toEqual(["p4"]);
});

it("harvests by touch into distinct hands and passes a dropped mango to a teammate", () => {
  const g = start(3, false, { dogs: 0 });
  put(1, g.fruit[0].x, g.fruit[0].z);
  tick(3);
  expect(handValues(g, "p1")).toEqual([1, 0]);
  expect(g.stock[0]).toBe(14);
  put(1, g.fruit[1].x, g.fruit[1].z);
  tick(5);
  expect(soloView(state, "p2").fighters[1].fruit).toEqual([1, 1]);
  put(1, 1, 5.3);
  tick(5);
  soloRules.apply(
    state,
    "p1",
    { type: "input", mx: 0, mz: 0, yaw: Math.PI, pitch: 0, l: true, r: false, j: false, seq: 1, round: 1 },
    0,
  );
  tick();
  expect(handValues(g, "p1")).toEqual([0, 1]);
  expect(g.loose).toHaveLength(1);
  const drop = g.loose[0];
  const lastNoise = g.rustles.get(0);
  put(1, HOME.x, HOME.z);
  put(2, drop.x, drop.z);
  tick(6);
  expect(g.score).toBe(1);
  expect(handValues(g, "p2")).toEqual([1, 0]);
  expect(g.rustles.get(0)).toBe(lastNoise);
  expect(g.loose).toHaveLength(0);
  state.game.seconds += 11;
  tick();
  expect(g.stock[0]).toBe(14);
});

it("alerts nearby dogs and leads them around the farmhouse to the noisy tree", () => {
  const g = start(3, false, { dogs: 2 });
  const [near, far] = g.dogs;
  Object.assign(near, { x: 0, z: 1.5 });
  Object.assign(far, { x: 27, z: -24 });
  const [mango] = g.fruit;
  put(1, mango.x, mango.z);
  tick(2);
  expect(near.investigate).toBe(0);
  expect(far.investigate).toBe(-1);
  expect(soloView(state, "p0").orchard?.rustles).toEqual([[0, g.rustles.get(0)]]);
  const [x, z] = g.garden.hedges.find(([x, z]) => x > 0 && z < -15)!;
  const thief = put(1, x, z);
  thief.pilot.input.crouch = true;
  tick(12);
  expect(soloView(state, "p0").fighters[1].b).toHaveLength(0);
  let detour = 0;
  for (let i = 0; i < 310; i++) {
    tick();
    detour = Math.max(detour, Math.abs(near.x));
    expect(near.target).toBe("");
    expect(Math.abs(near.x) >= 3.97 || Math.abs(near.z - FARMHOUSE[1] - 0.12) >= 2.375).toBe(true);
  }
  expect(detour).toBeGreaterThan(4);
  expect(distance(near, g.garden.trees[0])).toBeLessThan(2);
  expect(near.speed).toBe(0);
  expect(g.rustles.size).toBe(0);
  tick(42);
  expect(near.investigate).toBe(-1);
  expect(handValues(g, "p1")).toEqual([1, 0]);
});

it("hears a harvest across a bamboo screen without seeing the thief through it", () => {
  const g = start();
  const [dog] = g.dogs;
  const mango = g.fruit[8];
  Object.assign(dog, { x: mango.x, z: -6.3 });
  put(1, mango.x, mango.z);
  tick(3);
  expect(dog.investigate).toBe(2);
  expect(dog.target).toBe("");
  expect(dog.speed).toBeGreaterThan(3);
  expect(soloView(state, "p0").orchard?.dogs[0]).not.toHaveProperty("target");
});

it("breaks a chase when the thief hides and reacquires them when they stand up", () => {
  const g = start();
  const dog = g.dogs[0];
  put(1, g.fruit[0].x, g.fruit[0].z);
  tick(2);
  expect(dog.target).toBe("p1");
  const thief = put(1, -5.2, -9);
  thief.pilot.input.crouch = true;
  tick(10);
  expect(dog.target).toBe("");
  expect(dog.investigate).toBe(0);
  thief.pilot.input.crouch = false;
  tick();
  expect(dog.target).toBe("p1");
});

it("requires elevation for gold and washes dropped fruit ashore after a fall", () => {
  const g = start();
  const gold = g.garden.trees.find((tree) => tree.gold)!;
  const f = put(1, gold.x, gold.z + 2.3, 0.67);
  tick(5);
  expect(handValues(g, "p1")).toEqual([0, 0]);
  put(1, gold.x, gold.z + 1.4, 1.4);
  tick(8);
  expect(handValues(g, "p1")).toEqual([3, 0]);
  put(1, 4, 10, -2);
  tick(2);
  expect(f.out?.cause).toBe("fall");
  expect(handValues(g, "p1")).toEqual([0, 0]);
  expect(g.loose).toHaveLength(1);
  expect(g.loose[0].z).toBeGreaterThan(12);
  state.game.seconds += 3;
  tick();
  expect(f.out).toBeNull();
});

it("conceals a crouched thief from the keeper and dog, then allows capture and rescue", () => {
  const g = start();
  const thief = put(1, 5, 4);
  thief.pilot.input.crouch = true;
  tick(10);
  expect(soloView(state, "p0").fighters[1].b).toHaveLength(0);
  expect(soloView(state, "p1").fighters[1].b.length).toBeGreaterThan(0);
  put(0, 6.22, 4);
  tick(2);
  expect(thief.out).toBeNull();
  g.score = 2;
  g.bags.get("p1")!.hands[0] = 21;
  thief.pilot.input.crouch = false;
  tick(2);
  expect(thief.out?.cause).toBe("caught");
  expect(handValues(g, "p1")).toEqual([0, 0]);
  expect(g.loose).toHaveLength(1);
  expect(g.score).toBe(2);
  state.game.seconds += 25;
  tick();
  soloRules.apply(state, "p2", { type: "escape", round: 1 }, 0);
  expect(thief.out).not.toBeNull();
  put(2, COOP.x, COOP.z + 2);
  soloRules.apply(state, "p2", { type: "escape", round: 1 }, 0);
  expect(thief.out).toBeNull();
});

it("opens the gate and walks the rescued thief out from the cell, closing only when clear", () => {
  const g = start(3, false, { dogs: 0 });
  const guard = put(0, 2, 2);
  const thief = put(1, 3, 2);
  tick(2);
  expect(thief.out?.cell).toBe(0);
  expect(soloView(state, "p1").fighters[1].out?.cell).toBe(0);
  put(2, COOP.x + 1, COOP.z + 2.55);
  soloRules.apply(state, "p2", { type: "escape", round: 1 }, 0);
  tick(14);
  expect(thief.out?.cause).toBe("caught");
  const door = soloView(state).orchard!.door;
  expect(door).toBeGreaterThan(0);
  expect(door).toBeLessThan(1);
  expect(g.coop.doors[1].body.translation().x).toBeCloseTo(doorX(1, door), 3);
  tick(22);
  expect(thief.out).toBeNull();
  expect(position(thief).x).toBeCloseTo(coopPlaces[0][0], 1);
  expect(position(thief).z).toBeCloseTo(coopPlaces[0][2], 1);
  expect(g.coop.open).toBe(1);
  let last = position(thief).z;
  for (let i = 0; i < 100; i++) {
    tick();
    const p = position(thief);
    expect(Math.abs(p.z - last)).toBeLessThan(0.14);
    last = p.z;
  }
  expect(last).toBeGreaterThan(DOOR_Z + 0.5);
  expect(g.coop.leaving.size).toBe(0);
  expect(guard.out).toBeNull();
  tick(75);
  expect(g.coop.open).toBe(1);
  put(2, COOP.x + 2, COOP.z + 5);
  tick(60);
  expect(g.coop.open).toBe(0);
});

it("gives a group distinct cells and sends them through the same opening", () => {
  const g = start(10, false, { dogs: 0 });
  for (let i = 1; i <= 8; i++) {
    put(0, 2, 2);
    put(i, 3, 2);
    tick(2);
  }
  const group = state.game.fighters.slice(1, 9);
  expect(new Set(group.map((f) => f.out?.cell))).toHaveLength(8);
  tick(50);
  put(9, COOP.x, COOP.z + 2.6);
  soloRules.apply(state, "p9", { type: "escape", round: 1 }, 0);
  expect(group.every((f) => !f.out && position(f).z < DOOR_Z)).toBe(true);
  tick(160);
  expect(group.map((f) => position(f).z).filter((z) => z <= DOOR_Z)).toEqual([]);
  expect(g.coop.leaving.size).toBe(0);
});

it("throws a single sandal per cooldown and triggers a single-use trap", () => {
  const g = start();
  put(0, 2, 3);
  const f = put(1, 2, -2);
  tick(10);
  for (const seq of [1, 2]) soloRules.apply(state, "p0", { type: "throw", round: 1, seq }, 0);
  tick(22);
  expect(f.health.stunnedUntil).toBeGreaterThan(state.game.seconds);
  expect(g.guards[0].sandal).toBeNull();
  soloRules.apply(state, "p0", { type: "throw", round: 1, seq: 3 }, 0);
  expect(g.guards[0].sandal).toBeNull();
  for (let i = 0; i < 2; i++) soloRules.apply(state, "p0", { type: "escape", round: 1 }, 0);
  expect(g.traps).toHaveLength(1);
  put(0, 9, 1);
  const victim = put(2, 2, 3);
  tick(4);
  expect(g.traps).toHaveLength(0);
  expect(victim.health.stunnedUntil).toBeGreaterThan(state.game.seconds);
});

it("bites an exposed thief, then gives them time to escape", () => {
  const g = start();
  const f = put(1, g.dogs[0].x, g.dogs[0].z + 0.8);
  tick(4);
  expect(f.health.stunnedUntil).toBeGreaterThan(state.game.seconds);
  expect(g.dogs[0].rest).toBeGreaterThan(state.game.seconds + 5);
  expect(g.dogs[0].target).toBe("");
});

it.each(["fight", "done"] as const)("cannot shove a fellow thief but can push a neighbor during %s", phase => {
  start();
  state.game.phase = phase;
  put(1, 2, 4.7);
  const teammate = put(2, 2, 3.3);
  soloRules.apply(state, "p1", { type: "throw", round: 1, seq: 1 }, 0);
  expect(teammate.health.stunnedUntil).toBeLessThanOrEqual(0);
  put(2, 10, 13);
  const guard = put(0, 2, 3.3);
  soloRules.apply(state, "p1", { type: "throw", round: 1, seq: 2 }, 0);
  expect(guard.health.stunnedUntil).toBeGreaterThan(0);
});

it("lets the thief out after eight seconds without a rescue and resets bags next round", () => {
  const g = start(2, false, { jail: 8, duration: 90 });
  put(1, 2, 3);
  put(0, 3.2, 3);
  tick(2);
  expect(state.game.fighters[1].out?.cause).toBe("caught");
  state.game.seconds = 7.97;
  tick();
  expect(state.game.fighters[1].out?.cause).toBe("caught");
  tick(4);
  expect(state.game.fighters[1].out).toBeNull();
  expect(position(state.game.fighters[1]).z).toBeLessThan(DOOR_Z);
  tick(100);
  expect(position(state.game.fighters[1]).z).toBeGreaterThan(DOOR_Z);
  expect(g.coop.open).toBe(1);
  g.score = 1;
  state.game.seconds = 90;
  tick();
  state.game.remaining = 0;
  state.random = () => 0.99;
  tick();
  expect(state.game.orchard!.guards[0].id).toBe("p1");
  expect(state.game.orchard!.score).toBe(0);
  expect(soloRules.apply(state, "p1", { type: "throw", round: 1, seq: 3 }, 0)).toBe(false);
});

it("reveals a crouched thief only while the keeper aims at that bush", () => {
  start();
  const guard = put(0, 5, 0, 0.05, 0);
  const thief = put(1, 5, 4);
  thief.pilot.input.crouch = true;
  tick(8);
  expect(soloView(state, "p0").fighters[1].b).toHaveLength(0);
  guard.pilot.input.right = true;
  tick();
  expect(soloView(state, "p0").fighters[1].b.length).toBeGreaterThan(0);
  guard.pilot.input.yaw = Math.PI;
  tick();
  expect(soloView(state, "p0").fighters[1].b).toHaveLength(0);
});

it("sends a real bot after a local player and covers an absent keeper online", () => {
  const g = start(2, true);
  expect(g.guards[0].id).toBe("dummy-1");
  put(0, 3.8, 3);
  tick(40);
  expect(position(state.game.fighters[1]).z).toBeGreaterThan(-7);
  markAway(state.game, state.people, ["dummy-1"]);
  tick(2);
  expect(state.game.fighters[1].pilot.input.mz).toBe(1);
});

it("ends immediately on the joint goal with both thieves ranked first", () => {
  const g = start(4, false, { keepers: 2, goal: 3, dogs: 0 });
  expect(g.guards.map((k) => k.id)).toEqual(["p0", "p1"]);
  expect(g.dogs).toHaveLength(0);
  put(2, -1, HOME.z);
  put(3, 1, HOME.z);
  g.bags.get("p2")!.hands = [1, 2];
  g.bags.get("p3")!.hands = [3, 0];
  tick(4);
  expect(g.score).toBe(3);
  expect(g.winnerTeam).toBe("thieves");
  expect(soloRules.getResult(state)!.standings.map((p) => [p.rank, p.score])).toEqual([
    [2, 0],
    [2, 0],
    [1, 3],
    [1, 3],
  ]);
});

it("awards all neighbors the win at timeout", () => {
  const g = start(6, false, { keepers: 3, dogs: 4, duration: 60 });
  expect(g.dogs).toHaveLength(4);
  state.game.seconds = 60 - 1 / 60;
  tick();
  expect(g.winnerTeam).toBe("neighbors");
  expect(soloRules.getResult(state)!.standings.map((p) => p.rank)).toEqual([1, 1, 1, 2, 2, 2]);
});

it("leaves at least one thief and ends as soon as all are jailed in rescue mode", () => {
  const g = start(2, false, { keepers: 3, jail: 0 });
  expect(g.guards).toHaveLength(1);
  put(1, 2, 3);
  put(0, 3.2, 3);
  tick();
  expect(g.swept).toBe(true);
  expect(g.winnerTeam).toBe("neighbors");
  expect(state.game.phase).toBe("done");
  const standings = soloRules.getResult(state);
  tick(42);
  const thief = state.game.fighters[1];
  expect(g.coop.open).toBe(1);
  expect(thief.out).toBeNull();
  expect(position(thief).z).toBeLessThan(DOOR_Z);
  tick(145);
  expect(position(thief).z).toBeGreaterThan(DOOR_Z);
  expect(g.swept).toBe(true);
  expect(g.coop.open).toBe(1);
  expect(soloRules.getResult(state)).toEqual(standings);
});

it("keeps the yard playable after timeout without another capture, score or delayed winner change", () => {
  const g = start(3, false, { duration: 60, goal: 3, dogs: 0 });
  g.score = 2;
  state.game.seconds = 60 - 1 / 60;
  tick();
  const result = soloRules.getResult(state);
  expect(g.winnerTeam).toBe("neighbors");
  const thief = put(1, 1, 3);
  put(0, 2, 3);
  tick(4);
  expect(thief.out).toBeNull();
  expect(soloRules.apply(state, "p1", {
    type: "input", mx: 0, mz: 1, yaw: Math.PI, pitch: 0, l: false, r: false, j: false, seq: 1, round: 1,
  }, 0)).toBe(true);
  tick(30);
  expect(position(thief).z).toBeLessThan(2.6);
  thief.pilot.input.mz = 0;
  put(1, g.fruit[0].x, g.fruit[0].z);
  tick(4);
  expect(handValues(g, "p1")).toEqual([1, 0]);
  put(1, HOME.x, HOME.z);
  tick(10);
  expect(g.score).toBe(2);
  expect(soloRules.getResult(state)).toEqual(result);
  expect(state.game.seconds).toBeGreaterThan(60);
  expect(state.game.remaining).toBeCloseTo(7.2);
  tick(432);
  expect(state.round).toBe(2);
});

it.each([64, 80, 96])("keeps all fruit behind the house, inset from the fence, with gold deepest at width %s", (width) => {
  const g = start(3, false, { width, dogs: 0 });
  const { trees, edge } = g.garden;
  expect(trees).toEqual(orchardArena(g.garden.settings).garden!.trees);
  expect(trees).toHaveLength(({ 64: 10, 80: 21, 96: 36 })[width]!);
  const houses = g.garden.obstacles.filter(b => b.kind === "cargo" && b.size[0] > 7);
  expect(houses.map(b => b.at[0])).toEqual([FARMHOUSE[0]]);
  for (const [i, tree] of trees.entries()) {
    expect(trees.slice(i + 1).every(other => distance(tree, other) > 5.4)).toBe(true);
  }
  const ordinary = g.fruit.filter((a) => a.value === 1);
  const gold = g.fruit.filter((a) => a.value === 3);
  expect(ordinary.length).toBeGreaterThan(0);
  expect(gold.length).toBeGreaterThan(0);
  expect(Math.max(...gold.map((a) => a.z))).toBeLessThan(Math.min(...ordinary.map((a) => a.z)));
  for (const a of g.fruit) {
    expect(a.z).toBeLessThan(FARMHOUSE[1] - 3.3);
    expect(FRONT - a.z).toBeGreaterThan(16);
    expect(edge - Math.abs(a.x)).toBeGreaterThan(5);
    expect(edge + a.z).toBeGreaterThan(5);
  }
  for (const tree of trees) {
    expect(g.garden.hedges.every(([x, z]) => distance(tree, { x, z }) > 3.2)).toBe(true);
  }
  for (const x of [0, -11, 11]) {
    put(1, x, 3);
    tick(4);
    expect(handValues(g, "p1")).toEqual([0, 0]);
  }
});

it.each([64, 80, 96])("has a solid yard, walkable flanks and boats at width %s", (width) => {
  start(3, false, { width, dogs: 0 });
  for (const { x, z } of [{ x: 26, z: 12.45 }, { x: 21, z: 10 }, { x: -22, z: 10 }, ...BOATS]) {
    const f = put(1, x, z, 0.8);
    tick(50);
    expect(f.out).toBeNull();
    expect(f.pilot.grounded).toBe(true);
    expect(position(f).y).toBeGreaterThan(0.15);
  }
});

it("lets thieves through the gate but keeps every neighbor inside, including while jumping", () => {
  start(4, false, { keepers: 2, dogs: 0 });
  const left = put(0, -10, 3, 0.05, 0);
  const right = put(1, 10, 3, 0.05, 0);
  const thief = put(2, 0, 14);
  tick(25);
  for (const f of [left, right, thief]) f.pilot.input.mz = 1;
  tick(16);
  right.pilot.input.jump = true;
  tick(230);
  expect(position(left).z).toBeLessThan(FRONT);
  expect(position(right).z).toBeLessThan(FRONT);
  expect(position(thief).z).toBeLessThan(FRONT);
});

it("stops a running jump at the fence", () => {
  start(2, false, { dogs: 0 });
  const f = put(1, 7.06, 7.49);
  tick(26);
  Object.assign(f.pilot.input, { mz: 1 });
  tick(16);
  f.pilot.input.jump = true;
  tick(130);
  expect(position(f).z).toBeGreaterThan(FRONT);
});

it("can also vault by reaching up to the top with both hands and looking down", () => {
  start(2, false, { dogs: 0 });
  const f = put(1, 7.06, 7.49);
  tick(26);
  Object.assign(f.pilot.input, { pitch: 0.95, left: true, right: true });
  tick(45);
  f.pilot.input.mz = 1;
  tick(65);
  expect(f.pilot.grips.L && f.pilot.grips.R).toBeTruthy();
  expect(handPoint(f.doll, "L").y).toBeGreaterThan(FENCE_HEIGHT - 0.2);
  for (let i = 0; i < 165; i++) {
    f.pilot.input.pitch = Math.max(-1.05, 0.95 - i / 50);
    tick();
  }
  f.pilot.input.left = f.pilot.input.right = false;
  tick(50);
  expect(position(f).z).toBeLessThan(FRONT);
});

it("retains a release and re-press delivered in the same network tick", () => {
  start(2, false, { dogs: 0 });
  const f = put(1, 0, FARMHOUSE[1] - 2.255 - 1.65, 0.05, 0);
  let seq = 0;
  function send(held: boolean, jump: boolean, mz: number) {
    soloRules.apply(state, "p1", {
      type: "input", mx: 0, mz, yaw: 0, pitch: 0.2, l: held, r: held, j: jump, seq: ++seq, round: 1,
    }, 0);
  }
  tick(40);
  send(true, false, 0);
  tick(45);
  send(true, false, 1);
  tick(65);
  const startY = handPoint(f.doll, "L").y;
  send(true, true, 1);
  tick(3);
  send(true, false, 1);
  tick(12);
  expect(f.pilot.climb?.phase).toBe("pull");
  send(false, false, 1);
  send(true, false, 1);
  tick(30);
  expect(f.pilot.grips.L).toBeTruthy();
  expect(handPoint(f.doll, "L").y).toBeGreaterThan(startY + 0.4);
});

it("climbs the taller bamboo fence with a re-grip and W + Space while the camera stays level", () => {
  start(2, false, { dogs: 0 });
  const f = put(1, 7.06, 7.49);
  const input = f.pilot.input;
  tick(26);
  Object.assign(input, { pitch: 0, left: true, right: true });
  tick(45);
  input.mz = 1;
  tick(65);
  expect(f.pilot.grips.L ?? f.pilot.grips.R).toBeTruthy();
  const startY = handPoint(f.doll, "L").y;
  input.jump = true;
  tick(3);
  input.jump = false;
  tick(12);
  expect(f.pilot.climb?.phase).toBe("pull");
  input.left = input.right = false;
  tick(4);
  input.left = input.right = true;
  tick(24);
  expect(handPoint(f.doll, "L").y).toBeGreaterThan(startY + 0.4);
  expect(position(f).z).toBeGreaterThan(FRONT);
  input.jump = true;
  tick(3);
  expect(f.pilot.climb?.phase).toBe("mantle");
  input.jump = false;
  tick(93);
  expect(position(f).z).toBeLessThan(FRONT);
  expect(f.pilot.grips.L ?? f.pilot.grips.R).toBeNull();
  expect(input.pitch).toBe(0);
});

it("can jump from the bank onto the skiff without falling through the floor", () => {
  start(2, false, { dogs: 0 });
  const f = put(1, -5, 13, 0.08);
  tick(26);
  f.pilot.input.mz = 1;
  tick(16);
  f.pilot.input.jump = true;
  tick(40);
  f.pilot.input.mz = 0;
  tick(110);
  const hull = state.arena.pieces.find((p) => p.kind === "plaza" && p.at[0] === -5 && p.at[2] === 10)!;
  expect(Math.abs(position(f).z - hull.at[2])).toBeLessThan(hull.size[2] / 2);
  expect(Math.abs(position(f).x - hull.at[0])).toBeLessThan(hull.size[0] / 2);
  expect(f.pilot.grounded).toBe(true);
  expect(f.person.deaths).toBe(0);
});

it("honors custom garden dimensions and larger patrols without starting a dog in the coop", () => {
  const g = start(10, true, { keepers:9, dogs:8, width:81, duration:123, jail:13, goal:19 });
  tick(12);
  expect(g.guards).toHaveLength(9);
  expect(g.guards.every(guard => guard.id.startsWith("dummy-"))).toBe(true);
  expect(g.dogs).toHaveLength(8);
  expect(g.dogs.every(dog => distance(dog, COOP) > 2.2)).toBe(true);
  expect(soloView(state, "p0").orchard?.settings).toEqual({
    keepers:9, dogs:8, width:81, duration:123, jail:13, goal:19,
  });
});
