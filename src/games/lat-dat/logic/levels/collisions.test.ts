import { afterEach, beforeAll, expect, it } from "vitest";
import { RAPIER, initPhysics, worldGroups } from "../physics";
import { disposeState, latDatRules, type State } from "../rules";
import { v3 } from "../math";
import { placeRagdoll } from "../ragdoll/body";
import { STAND_HEIGHT } from "../ragdoll/anatomy";
import { courses } from "./courses";
import { decorLayout, foliageLayout } from "./scenery";

beforeAll(() => initPhysics());
let state: State;
afterEach(() => disposeState(state));

function start(map = "cloud") {
  state = latDatRules.create({
    players: [0, 1].map(seat => ({ seat, id: String(seat), name: "Test" })),
    matchId: "walls", settings: { map }, random: Math.random,
  });
  return state;
}

it.each(courses.map(m => m.id))("builds solid scenery and continuous collision for %s", map => {
  const { world, bodies, level, racers } = start(map);
  world.step();
  for (const { doll } of racers) for (const part of doll.bodies) expect(part.isCcdEnabled()).toBe(true);
  for (const { body } of bodies.props) if (body.isDynamic()) expect(body.isCcdEnabled()).toBe(true);
  const solid = (x: number, y: number, z: number) => {
    let hit = false;
    world.intersectionsWithPoint(v3(x, y, z), c => {
      hit = c.parent() === bodies.ground;
      return !hit;
    });
    expect(hit, `missing solid at ${x},${y},${z}`).toBeTruthy();
  };
  for (const { at: [x, y, z] } of level.signs) solid(x, y + 1.65, z);
  for (const { spawn: [x, y, z] } of level.checkpoints.slice(1)) solid(x + 2.2, y + 1, z - 0.5);
  for (const [name, spots] of Object.entries({ ...decorLayout(level), ...foliageLayout(level) })) {
    if (name === "tuft") continue;
    for (const p of spots) solid(p.x, p.y + 0.07 * p.scale, p.z);
  }
});

it("stops a fast crate and weight at a closed gate in a single tick", () => {
  const { world, bodies } = start("practice");
  const boxes = bodies.props.filter(p => p.id === "crate" || p.id === "weight");
  for (const [i, { body }] of boxes.entries()) {
    body.setTranslation(v3(i ? 0.8 : -0.8, 5.95, 34.5), true);
    body.setLinvel(v3(0, 0, 180), true);
  }
  for (let tick = 0; tick < 6; tick++) {
    world.step();
    for (const { body } of boxes) expect(body.translation().z).toBeLessThan(35.8);
  }
});

it("keeps a doll and its hands on the near side of a thin wall while changing direction", () => {
  const s = start();
  const { doll, pilot } = s.racers[0];
  placeRagdoll(doll, v3(0, 0.04, 0), 0);
  s.world.createCollider(RAPIER.ColliderDesc.cuboid(5, 2, 0.04)
    .setTranslation(0, 2, 1).setCollisionGroups(worldGroups), s.bodies.ground);
  let highest = 0, furthest = 0;
  for (let tick = 0; tick < 240; tick++) {
    pilot.input = { ...pilot.input, mz: 1, mx: tick % 18 < 9 ? 1 : -1 };
    latDatRules.step(s, 1 / 60, tick);
    highest = Math.max(highest, doll.part("pelvis").translation().y);
    for (const b of doll.bodies) furthest = Math.max(furthest, b.translation().z);
  }
  expect(furthest).toBeGreaterThan(0.65);
  expect(furthest).toBeLessThan(1);
  expect(highest).toBeLessThan(STAND_HEIGHT + 0.22);
});

it("keeps two players apart in a head-on collision", () => {
  const s = start();
  const [a, b] = s.racers;
  placeRagdoll(a.doll, v3(0, 0.04, -2), 0);
  placeRagdoll(b.doll, v3(0, 0.04, 2), Math.PI);
  b.pilot.facing = Math.PI;
  a.pilot.input.mz = b.pilot.input.mz = 1;
  b.pilot.input.yaw = Math.PI;
  let closest = Infinity;
  for (let i = 0; i < 100; i++) {
    latDatRules.step(s, 1 / 60, i);
    const p = a.doll.part("pelvis").translation(), q = b.doll.part("pelvis").translation();
    closest = Math.min(closest, Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z));
  }
  expect(closest).toBeGreaterThan(0.5);
  expect(closest).toBeLessThan(1.3);
});

it("does not launch a player alternating WASD on a loose crate", () => {
  const s = start();
  const crate = s.bodies.props.find(p => p.id === "crate")!.body;
  crate.setTranslation(v3(0, 0.61, 0), true);
  const { doll, pilot } = s.racers[0];
  placeRagdoll(doll, v3(0, 1.25, 0), 0);
  let peak = 0;
  for (let i = 0; i < 180; i++) {
    const [mx, mz] = [[0, 1], [-1, 0], [0, -1], [1, 0]][Math.floor(i / 5) % 4];
    pilot.input = { ...pilot.input, mx, mz };
    latDatRules.step(s, 1 / 60, i);
    peak = Math.max(peak, doll.part("pelvis").translation().y);
  }
  expect(peak).toBeLessThan(1.25 + STAND_HEIGHT + 0.2);
});
