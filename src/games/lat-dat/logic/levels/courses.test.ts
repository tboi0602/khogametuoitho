import { driveBridge } from "./bridge";
import { afterEach, beforeAll, expect, it } from "vitest";
import { initPhysics } from "../physics";
import { disposeState, latDatRules, removeRacer, respawn, view, type State } from "../rules";
import { placeRagdoll } from "../ragdoll/body";
import { qPitch, v3 } from "../math";
import { course, courses, validateLevel } from "./courses";
import { progress, validProgress, type Progress } from "./progress";
import { updateGrip } from "../ragdoll/grab";
import { PARTS, PART_INDEX } from "../ragdoll/anatomy";
import { handPoint } from "../ragdoll/arms";

beforeAll(() => initPhysics());
let state: State;
afterEach(() => {
  if (state) disposeState(state);
});
function start(map: string, n: number, resume?: Progress) {
  state = latDatRules.create({
    matchId: "m",
    players: Array.from({ length: n }, (_, seat) => ({ id: String(seat), seat, name: "Player" })),
    settings: { map, resume },
    random: Math.random,
  });
  return state;
}
function advance(ticks: number) {
  for (let i = 0; i < ticks; i++) latDatRules.step(state, 1 / 60, i);
}
it("filters co-op maps and rejects broken connections", () => {
  expect(course("relay", false).id).toBe("cloud");
  const level = course("relay");
  expect(() => validateLevel({ ...level, decks: [] })).toThrow();
  expect(() => validateLevel({ ...level, props: [...level.props, ...level.props] })).toThrow();
});
it.each([2, 3, 4])("requires simultaneous distinct players, then latches permanently with %i", (n) => {
  const s = start("relay", n);
  const [a, b] = s.racers;
  placeRagdoll(b.doll, v3(-1.4, 4.85, 17.6), 0);
  advance(40);
  expect(s.checkpoint).toBe(0);
  placeRagdoll(a.doll, v3(-1.9, 4.85, 4.4), 0);
  advance(60);
  expect(s.latches.mill.locked).toBe(true);
  expect(s.checkpoint).toBe(1);
  respawn(s, a);
  advance(60);
  expect(s.latches.mill.locked).toBe(true);
  expect(a.doll.part("pelvis").translation().z).toBeGreaterThan(18);
  removeRacer(s, b.id);
  const tick = s.tick;
  advance(5);
  expect(s.tick === tick).toBe(n === 2);
});
it("accepts a crate at the near pad in solo", () => {
  const s = start("practice", 1);
  s.bodies.props[0].body.setTranslation(v3(-1.9, 5.4, 4.4), true);
  placeRagdoll(s.racers[0].doll, v3(-1.4, 4.85, 17.6), 0);
  advance(60);
  expect(s.checkpoint).toBe(1);
});
it.each(courses.filter(m=>!m.route).map((m) => m.id))("restores a verified checkpoint in %s", (id) => {
  const m = course(id),
    save = progress(m, 1);
  expect(validProgress(m, { ...save, revision: 5 })).toBe(false);
  expect(validProgress(m, { ...save, checkpoint: 99 })).toBe(false);
  const s = start(id, 4, save);
  advance(120);
  expect(s.checkpoint).toBe(1);
  expect(view(s).props.every(Number.isFinite)).toBe(true);
  expect(s.racers.every((r) => r.falls === 0 && !r.pilot.grips.L)).toBe(true);
});
it("cleans incoming links before every reset and blocks accidental recapture", () => {
  const s = start("cloud", 2);
  const [a, b] = s.racers;
  for (let i = 0; i < 100; i++) {
    // Isolate the grip from floor contacts. Touch the chest surface, not its centre.
    placeRagdoll(a.doll, v3(0, 5, 0), 0);
    const hand = handPoint(a.doll, "L");
    placeRagdoll(b.doll, v3(hand.x, hand.y - PARTS[PART_INDEX.chest].at[1], hand.z + 0.28), 0);
    advance(1);
    a.pilot.input.left = true;
    updateGrip(s.world, a.doll, a.pilot, "L");
    expect(a.pilot.grips.L).toBeTruthy();
    respawn(s, b);
    expect(a.pilot.grips.L).toBeNull();
    expect(a.pilot.blocked.L).toBe(true);
    a.pilot.input.left = false;
    updateGrip(s.world, a.doll, a.pilot, "L");
  }
});

it("launches the second player across when the near pad is held", () => {
  const s = start("relay", 2);
  placeRagdoll(s.racers[0].doll, v3(-1.9, 4.85, 4.4), 0);
  placeRagdoll(s.racers[1].doll, v3(-3.35, 4.85, 7), 0);
  advance(118);
  const p = s.racers[1].doll.part("pelvis").translation();
  expect(p.z).toBeGreaterThan(16);
  expect(p.y).toBeGreaterThan(5);
});
it("recovers from a hard lateral impact on supported ground", () => {
  const s = start("cloud", 1);
  const a = s.racers[0];
  advance(30);
  a.doll.part("pelvis").applyImpulse(v3(60, 0, 0), true);
  advance(1);
  expect(a.pilot.recovery.phase).toBe("fallen");
  advance(100);
  expect(a.pilot.recovery.phase).toBe("walk");
  expect(a.falls).toBe(0);
});

it("does not let an unattended lever replace a player and returns it to neutral", () => {
  const s = start("relay", 2);
  const lever = s.bodies.decks.get("mill-lever")!;
  lever.setRotation(qPitch(0.6), true);
  advance(1);
  expect(s.latches.mill.near).toBe(false);
  advance(180);
  expect(Math.abs(lever.rotation().x)).toBeLessThan(0.05);
});

it("allows a held, tilted lever instead of the near switch", () => {
  const s = start("relay", 2);
  const a = s.racers[0];
  const lever = s.bodies.decks.get("mill-lever")!;
  placeRagdoll(a.doll, v3(2.19, 4.85, 3.79), 0);
  advance(1);
  a.pilot.input.left = true;
  updateGrip(s.world, a.doll, a.pilot, "L");
  expect(a.pilot.grips.L?.body.handle).toBe(lever.handle);
  lever.setRotation(qPitch(0.6), true);
  driveBridge(s, s.level.stations[0], 1 / 60);
  expect(s.latches.mill.near).toBe(true);
});
