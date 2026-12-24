import { unpackProps } from "../cloud-snapshot";
import { afterEach, beforeAll, expect, it } from "vitest";
import { initPhysics } from "../physics";
import { v3 } from "../math";
import { disposeState, removeRacer, returnRacer, latDatRules as rules, respawn, type State, view } from "../rules";
import { course } from "./courses";
import { nextFlag, touchFlag } from "./personal-flags";
import { placeRagdoll } from "../ragdoll/body";
import { updateGrip } from "../ragdoll/grab";
import { handPoint } from "../ragdoll/arms";
import { windAt } from "./flight";
beforeAll(() => initPhysics());
let s: State | undefined;
afterEach(() => {
  if (s) disposeState(s);
  s = undefined;
});
function start(n = 1) {
  return (s = rules.create({
    matchId: "cloud-run",
    players: Array.from({ length: n }, (_, seat) => ({ seat, id: "p" + seat, name: "Bạn" })),
    settings: { map: "cloud" },
    random: Math.random,
  }));
}
function tick(s: State, n = 1) {
  for (let i = 0; i < n; i++) rules.step(s, 1 / 60, i);
}
it("keeps the other three level formats and requires all four merges on each of 81 paths", () => {
  for (const id of ["practice", "relay", "glacier"]) {
    expect(course(id).revision).toBe(1);
    expect(course(id).props.map((p) => p.id)).toEqual(["crate", "weight"]);
  }
  const level = course("cloud");
  expect(level.checkpoints).toHaveLength(20);
  for (let path = 0; path < 81; path++) {
    let current = 0;
    for (let i = 0; i < 4; i++) {
      const branch = Math.floor(path / 3 ** i) % 3;
      const steps = [4 * i + 1, ...(branch === 2 ? [] : [branch === 0 ? 4 * i + 2 : 16 + i]), 4 * i + 3];
      for (const step of steps) {
        expect(nextFlag(current, step, branch === 2)).toBe(true);
        current = step;
      }
      if (i < 3) {
        expect(nextFlag(current, current + 1, false)).toBe(true);
        current++;
      }
    }
    expect(current).toBe(15);
  }
  expect(nextFlag(1, 3, false)).toBe(false);
  expect(nextFlag(1, 7, true)).toBe(false);
});
it("advances and resets individual routes independently and rejects an early goal", () => {
  const s = start(4);
  const [a, b, c, d] = s.racers;
  for (const r of [a, b, c]) touchFlag(s.level, r, v3(0, 4, 22));
  touchFlag(s.level, a, v3(-11, 6, 45));
  touchFlag(s.level, b, v3(20, 2, 48));
  c.pilot.flying = true;
  touchFlag(s.level, c, v3(...s.level.route!.marks[0]));
  c.pilot.flying = false;
  touchFlag(s.level, c, v3(0, 10, 76));
  for (const r of s.racers) respawn(s, r);
  tick(s, 60);
  expect(view(s).racers.map((r) => r.flag)).toEqual([2, 16, 3, 0]);
  placeRagdoll(d.doll, v3(0, 64.1, 525), 0);
  tick(s, 10);
  expect(d.finishedAt).toBeNull();
});
it("supports all 20 respawn points from a reset world", () => {
  const s = start(),
    r = s.racers[0];
  for (let i = 0; i < 20; i++) {
    r.flag = i;
    respawn(s, r);
    tick(s, 40);
    const p = r.doll.part("pelvis").translation();
    expect(r.flag).toBe(i);
    expect(Math.abs(p.y - s.level.checkpoints[i].spawn[1])).toBeLessThan(1.4);
    expect(r.falls).toBe(0);
  }
});
it("picks up a parked kite and resets a released wing without duplicate bodies", () => {
  const s = start(),
    r = s.racers[0];
  r.flag = 1;
  const kite = s.bodies.props.find((p) => p.id === "kite-1-1")!.body;
  const home = kite.translation();
  placeRagdoll(r.doll, v3(home.x, 3.1, home.z - 1), 0);
  tick(s, 2);
  const hand = handPoint(r.doll, "L");
  kite.setTranslation(hand, true);
  kite.setNextKinematicTranslation(hand);
  tick(s);
  r.pilot.input.left = true;
  updateGrip(s.world, r.doll, r.pilot, "L");
  expect(r.pilot.grips.L?.body).toBe(kite);
  tick(s, 10);
  expect(kite.isDynamic()).toBe(true);
  expect(unpackProps(s.level, view(s, true)).props).toEqual(view(s).props);
  r.pilot.input.left = false;
  tick(s, 2);
  expect(r.pilot.grips.L).toBeNull();
  respawn(s, r);
  tick(s, 430);
  expect(kite.translation().z).toBeCloseTo(home.z);
  expect(view(s).props.every(Number.isFinite)).toBe(true);
  expect(unpackProps(s.level, view(s, true)).props).toEqual(view(s).props);
  const wind = s.level.route!.wind;
  expect(windAt(wind, v3(0, 6, 30)).y).toBeGreaterThan(0);
  expect(windAt(wind, v3(0, 60, 30)).y).toBe(0);
});

it("walks from the spawn up to Kite Station without hitting a hidden lip", () => {
  const s = start(),
    r = s.racers[0];
  r.pilot.input.mz = 1;
  tick(s, 620);
  expect(r.doll.part("pelvis").translation().z).toBeGreaterThan(15);
  expect(r.flag).toBe(1);
});
it("retains the checkpoint, seat and look while detaching the disconnected player", () => {
  const s = start(4),
    r = s.racers[1];
  r.flag = 5;
  r.visited = 33;
  respawn(s, r);
  const other = s.racers[0].doll.part("pelvis");
  removeRacer(s, r.id);
  expect(s.racers).toHaveLength(3);
  expect(returnRacer(s, "stranger")).toBe(false);
  expect(returnRacer(s, r.id)).toBe(true);
  expect(returnRacer(s, r.id)).toBe(false);
  expect(s.racers[1]).toMatchObject({ flag: 5, visited: 33, seat: 1, look: r.look, ack: 0 });
  expect(s.racers[0].doll.part("pelvis")).toBe(other);
  expect(s.racers[1].doll.part("pelvis").translation().z).toBeCloseTo(128);
});

it("restores only matching personal checkpoints across changed seats, rejects stale or shared saves", () => {
  const members = { a: { flag: 2, visited: 7, fin: null }, b: { flag: 5, visited: 63, fin: null } };
  const players = ["b", "a", "new"].map((id, seat) => ({ id, seat, name: "Trùng tên" }));
  const revision = course("cloud").revision;
  for (const rev of [revision, revision - 1]) {
    s = rules.create({
      matchId: "new",
      players,
      settings: {
        map: "cloud",
        crew: { run: "original", revision: rev, members },
        resume: { map: "cloud", revision, checkpoint: 9, locks: [] },
      },
      random: Math.random,
    });
    tick(s, 120);
    expect(view(s).racers.map((r) => r.flag)).toEqual(rev === revision ? [5, 2, 0] : [0, 0, 0]);
    expect(s.racers.every((r) => !r.falls && !r.pilot.grips.L && !r.pilot.grips.R)).toBe(true);
    expect(view(s).props.every(Number.isFinite)).toBe(true);
    disposeState(s);
    s = undefined;
  }
});
it("reaches a handle from the ground with normal input and gets lift from the updraft", () => {
  const s = start(),
    r = s.racers[0];
  const kite = s.bodies.props.find((p) => p.id === "kite-1-1")!.body;
  const home = kite.translation();
  r.flag = 1;
  placeRagdoll(r.doll, v3(home.x, 3.05, home.z - 0.87), 0);
  tick(s, 40);
  r.pilot.input = { ...r.pilot.input, left: true, right: true, pitch: 0 };
  tick(s, 35);
  expect(r.pilot.grips.L?.body ?? r.pilot.grips.R?.body).toBe(kite);
  r.pilot.input.mz = 1;
  tick(s, 90);
  const p = r.doll.part("pelvis").translation();
  expect(p.y).toBeGreaterThan(4.3);
  expect(p.y).toBeLessThan(15);
  expect(p.z).toBeGreaterThan(home.z);
  removeRacer(s, r.id);
  tick(s, 12);
  expect(s.absent.has(r.id)).toBe(true);
  expect(kite.isValid()).toBe(true);
});

it("holds all four gates closed for a lone runner and opens them for a pair on distinct pads", () => {
  const s = start(2),
    [a, b] = s.racers;
  for (const g of s.level.route!.gates) {
    const flag = g.section * 4 + 3;
    a.flag = b.flag = flag;
    respawn(s, a);
    respawn(s, b);
    const gate = s.bodies.props.find((p) => p.id === g.id)!.body;
    const startY = gate.translation().y;
    a.pilot.input.mz = 1;
    tick(s, 175);
    expect(a.doll.part("pelvis").translation().z).toBeLessThan(g.blue[2] + 3.8);
    a.pilot.input.mz = 0;
    const stand = (r: typeof a, [x, y, z]: number[]) => placeRagdoll(r.doll, v3(x, y + 0.2, z), 0);
    stand(a, g.blue);
    tick(s, 64);
    expect(s.latches[g.id]).toMatchObject({ near: true, far: false, locked: false });
    stand(b, g.gold);
    tick(s, 30);
    expect(s.latches[g.id].locked).toBe(false);
    tick(s, 130);
    expect(s.latches[g.id].locked).toBe(true);
    expect(gate.translation().y).toBeCloseTo(startY + 4.9, 1);
  }
}, 15000);
it("lets a scout on the purple island brake a hazard and unlock the exit for a remote teammate", () => {
  const s = start(2),
    [scout, runner] = s.racers;
  const g = s.level.route!.gates[0];
  scout.flag = 1;
  runner.flag = 3;
  placeRagdoll(scout.doll, v3(20, 1.1, 48), 0);
  placeRagdoll(runner.doll, v3(g.gold[0], g.gold[1] + 0.2, g.gold[2]), 0);
  tick(s, 80);
  expect(scout.flag).toBe(16);
  expect(runner.flag).toBe(3);
  expect(s.latches[g.id].locked).toBe(true);
  expect(s.motors.get("guard-2")!).toBeLessThan(0.6);
  expect(view(s).secrets).toBe(1);
  removeRacer(s, scout.id);
  tick(s, 10);
  expect(s.latches[g.id].near).toBe(true);
  expect(s.latches[s.level.route!.gates[1].id].locked).toBe(false);
});
it("returns lost ballast and allows a solo player to leave it on one pad", () => {
  const s = start(),
    a = s.racers[0],
    g = s.level.route!.gates[2];
  const weight = s.bodies.props.find((p) => p.id === g.supply)!.body;
  const home = weight.translation();
  weight.setTranslation(v3(0, 10, 361), true);
  tick(s, 5);
  expect(weight.translation().z).toBeCloseTo(home.z);
  weight.setTranslation(v3(g.blue[0], g.blue[1] + 0.62, g.blue[2]), true);
  a.flag = 11;
  placeRagdoll(a.doll, v3(g.gold[0], g.gold[1] + 0.22, g.gold[2]), 0);
  tick(s, 100);
  expect(s.latches[g.id].locked).toBe(true);
});
it("strikes on actual contact, throws a doll off the bridge and returns it to its own flag", () => {
  const s = start(2),
    r = s.racers[0];
  const guard = s.level.route!.machines.find((m) => m.id === "guard-2")!;
  const [x, y, z] = guard.at,
    yaw = guard.yaw!;
  r.flag = 2;
  placeRagdoll(r.doll, v3(x - 2.45 * Math.cos(yaw), y - 0.59, z + 2.45 * Math.sin(yaw)), 0);
  tick(s, 12);
  expect(r.pilot.lastStrike).toBeDefined();
  tick(s, 85);
  const p = r.doll.part("pelvis").translation();
  expect(Math.abs(p.x - (x - 2.45 * Math.cos(yaw)))).toBeGreaterThan(4.5);
  tick(s, 120);
  expect(r.falls).toBe(1);
  expect(r.flag).toBe(2);
  expect(s.racers[1].falls).toBe(0);
});
it("requires flying through the hoop and blocks bypass of a closed gate or beacon", () => {
  const s = start(),
    r = s.racers[0];
  r.flag = 1;
  touchFlag(s.level, r, v3(...s.level.route!.marks[0]));
  expect(r.shortcut).toBe(false);
  r.pilot.flying = true;
  touchFlag(s.level, r, v3(0, 8, 49));
  expect(r.shortcut).toBe(false);
  r.pilot.flying = false;
  r.flag = 3;
  placeRagdoll(r.doll, v3(2, 11.1, 101), 0);
  tick(s, 6);
  expect(r.flag).toBe(3);
  r.flag = 15;
  placeRagdoll(r.doll, v3(0, 64.1, 525), 0);
  tick(s, 6);
  expect(r.finishedAt).toBeNull();
  s.latches[s.level.route!.gates[3].id].locked = true;
  tick(s, 5);
  expect(r.finishedAt).not.toBeNull();
});

it.each([
  [1, 0],
  [5, 0],
  [9, 35],
  [13, 0],
  [15, 18],
])("can fly from station %i by timing a normal two-hand takeoff", (i, delay) => {
  const s = start(),
    r = s.racers[0];
  const wing = s.level.props
    .filter((p) => p.wing && p.id.split("-")[1] === String(i))
    .sort((a, b) => Math.abs(a.at[0]) - Math.abs(b.at[0]))[0];
  const [x, y, z] = wing.at;
  r.flag = i;
  if (i === 15) s.latches["wind-lock-3"].locked = true;
  placeRagdoll(r.doll, v3(x, y - 1.3, z - 0.87), 0);
  tick(s, 40 + delay);
  const input = r.pilot.input;
  input.pitch = 0;
  input.left = input.right = true;
  tick(s, 34);
  input.mz = 1;
  let hoop = false;
  for (let k = 0; k < 44; k++) {
    tick(s, 15);
    const p = r.doll.part("pelvis").translation();
    hoop ||= r.shortcut;
    if (i === 15 && p.z > 514) {
      input.right = input.left = false;
      input.yaw = Math.atan2(-p.x, 525 - p.z);
    }
    if (i !== 15 && p.z > s.level.checkpoints[i + 2].spawn[2] - 8) input.right = input.left = false;
    if (r.flag === i + 2 || r.finishedAt !== null || r.falls) break;
  }
  expect(r.falls).toBe(0);
  if (i === 15) expect(r.finishedAt).not.toBeNull();
  else {
    expect(hoop).toBe(true);
    expect(r.flag).toBe(i + 2);
  }
});
